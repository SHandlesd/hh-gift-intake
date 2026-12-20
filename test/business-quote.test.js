import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';

const authorization = 'Basic ' + Buffer.from('fake-owner:local-only-fake-desk-password').toString('base64');

async function launch(enabled, webhookURL = '') {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'hh-quote-'));
  const port = 32000 + Math.floor(Math.random() * 5000);
  const child = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, BUSINESS_QUOTE_ENABLED: enabled ? '1' : '0', PORT: String(port), DATA_DIR: dataDir, WEBHOOK_URL: webhookURL, WEBHOOK_SECRET: '', STUDIO_DESK_USER: 'fake-owner', STUDIO_DESK_PASSWORD: 'local-only-fake-desk-password' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = 'http://127.0.0.1:' + port;
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const ended = once(child, 'exit');
      child.kill();
      await ended;
    }
    await rm(dataDir, { recursive: true, force: true });
  };
  for (let i = 0; i < 75; i++) {
    try { if ((await fetch(base + '/api/health')).ok) return { base, stop }; } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  await stop();
  throw new Error('Local app did not start');
}

function payload() {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    businessName: 'Sample Studio', name: 'Sample Contact', email: 'sample@example.test',
    projectType: 'Name badges', quantityExact: '12', receiveBy: '2027-01-22',
    description: 'Sage badges with names and titles.', rightsAcknowledgment: '1', inspirationCount: '0',
  })) data.set(key, value);
  return data;
}

test('business quotes stay off until explicitly enabled', async () => {
  const { base, stop } = await launch(false);
  try {
    assert.equal((await fetch(base + '/business-quote')).status, 404);
    assert.equal((await fetch(base + '/api/business-quotes', { method: 'POST', body: payload() })).status, 404);
    assert.equal((await fetch(base)).status, 200);
  } finally { await stop(); }
});

test('business intake renders and validates before adding to the same queue', async () => {
  const received = [];
  const receiver = http.createServer((req, res) => {
    const body = [];
    req.on('data', chunk => body.push(chunk));
    req.on('end', () => { received.push(JSON.parse(Buffer.concat(body).toString())); res.writeHead(204).end(); });
  });
  receiver.listen(0, '127.0.0.1');
  await once(receiver, 'listening');
  const { base, stop } = await launch(true, 'http://127.0.0.1:' + receiver.address().port);

  try {
    const html = await (await fetch(base + '/business-quote')).text();
    assert.match(html, /Request a Business Quote/);
    assert.match(html, /type="checkbox" value="1" required/);
    assert.doesNotMatch(html, /type="checkbox"[^>]*\bchecked/);
    for (const key of ['rightsAcknowledgment', 'businessName', 'projectType', 'quantityExact']) {
      const missing = payload();
      missing.delete(key);
      const reply = await fetch(base + '/api/business-quotes', { method: 'POST', body: missing });
      assert.equal(reply.status, 400, key);
      assert.ok((await reply.json()).errors[key], key);
    }
    const valid = await fetch(base + '/api/business-quotes', { method: 'POST', body: payload() });
    const result = await valid.json();
    assert.equal(valid.status, 201, JSON.stringify(result));
    assert.match(result.inquiry.request.description, /Business: Sample Studio\nProject: Name badges/);
    assert.equal((await fetch(base + '/api/submissions')).status, 401);
    const queue = await (await fetch(base + '/api/submissions', { headers: { authorization } })).json();
    for (let i = 0; !received.length && i < 40; i++) await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(received.length, 1);
    assert.equal(received[0].event, 'gift_inquiry.created');
    assert.equal(received[0].inquiry.reference, result.reference);
    assert.equal(queue.count, 1);
    assert.equal((await fetch(base + '/')).status, 200);
  } finally { await stop(); await new Promise(resolve => receiver.close(resolve)); }
});
