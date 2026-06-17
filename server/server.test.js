const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');

const rootDir = path.join(__dirname, '..');
const serverEntry = path.join(rootDir, 'server', 'server.js');

function waitForOutput(child, expected) {
  return new Promise((resolve, reject) => {
    let output = '';

    const cleanup = () => {
      child.stdout.off('data', onData);
      child.stderr.off('data', onData);
      child.off('exit', onExit);
      clearTimeout(timeout);
    };

    const onData = (chunk) => {
      output += chunk.toString();

      if (output.includes(expected)) {
        cleanup();
        resolve();
      }
    };

    const onExit = (code) => {
      cleanup();
      reject(new Error(`Server exited with code ${code} before printing "${expected}".\n${output}`));
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for "${expected}".\n${output}`));
    }, 3000);

    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.once('exit', onExit);
  });
}

function get(pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get(`http://127.0.0.1:3002${pathname}`, (res) => {
      let body = '';

      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => resolve({ statusCode: res.statusCode, body }));
    });

    req.on('error', reject);
  });
}

function readSseEvent() {
  return new Promise((resolve, reject) => {
    let body = '';

    const req = http.get('http://127.0.0.1:3001', (res) => {
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;

        if (body.includes('\n\n')) {
          req.destroy();
          resolve(body);
        }
      });
    });

    const timeout = setTimeout(() => {
      req.destroy();
      reject(new Error(`Timed out waiting for SSE event.\n${body}`));
    }, 3000);

    req.on('error', (error) => {
      clearTimeout(timeout);

      if (body) {
        resolve(body);
        return;
      }

      reject(error);
    });

    req.on('close', () => {
      clearTimeout(timeout);
    });
  });
}

test('server entry starts child servers from the repository root', async (t) => {
  const child = spawn(process.execPath, [serverEntry], {
    cwd: rootDir,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // The server process may already have exited if startup failed.
    }
  });

  await Promise.all([
    waitForOutput(child, 'HTTP Server running'),
    waitForOutput(child, 'SSE Server running'),
  ]);

  const sseEvent = readSseEvent();
  const response = await get('/message');

  assert.equal(response.statusCode, 200);
  assert.equal(response.body, 'success');

  const event = await sseEvent;

  assert.match(event, /event:MessageCount/);
  assert.match(event, /data:\{"count":1\}/);
});
