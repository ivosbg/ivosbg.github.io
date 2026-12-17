import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

async function getFreePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForHealth(child, port, output) {
  const deadline = Date.now() + 12_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Node server exited before becoming ready. Output:\n${output()}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return response;
    } catch {
      // The server may still be starting; retry briefly.
    }
    await delay(100);
  }
  throw new Error(`Node server did not become ready in time. Output:\n${output()}`);
}

test('Node server starts, serves its health endpoint, and serves the app shell', async t => {
  const port = await getFreePort();
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: projectRoot,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', chunk => { logs += chunk; });
  child.stderr.on('data', chunk => { logs += chunk; });

  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit');
    }
  });

  const healthResponse = await waitForHealth(child, port, () => logs);
  const health = await healthResponse.json();
  assert.equal(health.ok, true);
  assert.equal(health.city, 'Sofia');

  const pageResponse = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(pageResponse.status, 200);
  assert.match(await pageResponse.text(), /Sofia Motion/);

  const configResponse = await fetch(`http://127.0.0.1:${port}/config.js`);
  assert.equal(configResponse.status, 200);
  assert.match(await configResponse.text(), /mode: 'server'/);
});
