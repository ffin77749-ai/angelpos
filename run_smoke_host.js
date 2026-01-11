// run_smoke_host.js
// Spawns the backend server in host mode, waits for readiness, runs the smoke test, then tears down.
import { spawn } from 'child_process';
import path from 'path';
// resolve fetch at runtime (prefer global fetch, fallback to dynamic import of node-fetch)

// Build-then-run approach: compile backend TS to JS and run the compiled server.
const BUILD_CMD = 'node';
const BUILD_ARGS = ['node_modules/typescript/bin/tsc', '-p', 'backend/tsconfig.json'];
const SERVER_CMD = 'node';
const SERVER_ARGS = ['backend/dist/server.js'];
const SMOKE_SCRIPT = path.join('tools', 'smoke_test_host.js');
const BASE = process.env.BASE || 'http://127.0.0.1:3001';

async function waitForReady(timeoutMs = 30000, intervalMs = 500) {
  const start = Date.now();
  let localFetch = global.fetch;
  if (!localFetch) {
    try {
      const mod = await import('node-fetch');
      localFetch = mod && (mod.default || mod);
    } catch (e) {
      console.error('[RUNNER] fetch not available and node-fetch could not be imported');
      process.exit(2);
    }
  }

  while (Date.now() - start < timeoutMs) {
    try {
      const res = await localFetch(BASE + '/api/health');
      if (res && res.ok) {
        const j = await res.json();
        if (j && j.ok && j.isAuthoritative) return true;
      }
    } catch (e) {
      // ignore
    }
    await new Promise(r => setTimeout(r, intervalMs));
  }
  return false;
}

(async () => {
  const env = Object.assign({}, process.env, { SERVER_MODE: 'host' });
  console.log('Building backend with:', BUILD_CMD, BUILD_ARGS.join(' '));
  const build = spawn(BUILD_CMD, BUILD_ARGS, { env, stdio: 'inherit' });
  const buildExit = await new Promise((resolve) => build.on('exit', (code) => resolve(code)));
  if (buildExit !== 0) {
    console.error('Backend build failed with code', buildExit);
    process.exit(2);
  }

  console.log('Starting server:', SERVER_CMD, SERVER_ARGS.join(' '));
  const server = spawn(SERVER_CMD, SERVER_ARGS, { env, stdio: 'inherit' });

  let serverExited = false;
  server.on('exit', (code, sig) => {
    serverExited = true;
    console.log('Server process exited:', code, sig);
  });

  try {
    const ready = await waitForReady(30000, 500);
    if (!ready) {
      throw new Error('Server did not become ready within timeout');
    }
    console.log('Server ready, running smoke test');

    const smoke = spawn('node', [SMOKE_SCRIPT], { env: process.env, stdio: 'inherit' });
    smoke.on('exit', (code) => {
      console.log('Smoke test exited with code', code);
      // Tear down server
      try {
        if (!serverExited && server && server.pid) {
          console.log('Killing server process', server.pid);
          try { server.kill('SIGINT'); } catch (e) {}
          setTimeout(() => { try { server.kill('SIGKILL'); } catch (e) {} }, 2000);
        }
      } catch (e) {}
      process.exit(code === null ? 1 : code);
    });
    smoke.on('error', (err) => {
      console.error('Failed to start smoke test process', err);
      try { if (!serverExited) server.kill('SIGKILL'); } catch (e) {}
      process.exit(2);
    });
  } catch (err) {
    console.error('Error waiting for server readiness:', err && (err.stack || err));
    try { if (!serverExited) server.kill('SIGKILL'); } catch (e) {}
    process.exit(2);
  }
})();
