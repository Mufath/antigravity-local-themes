/* Local-only Antigravity Plugin Sidecar for Antigravity Local Themes.
 * Connects strictly to 127.0.0.1 DevToolsActivePort (no external network, no child_process, no app.asar edits).
 */
'use strict';

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAYLOAD_PATH = path.resolve(__dirname, '..', '..', 'theme-preload.js');
const POLL_INTERVAL_MS = 3000;

function devToolsActivePortPath() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  const cfg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(cfg, 'Antigravity', 'DevToolsActivePort');
}

function readCdpPort() {
  try {
    const raw = fs.readFileSync(devToolsActivePortPath(), 'utf8').trim();
    const firstLine = raw.split(/\r?\n/)[0]?.trim() || '';
    const port = Number(firstLine);
    return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
  } catch {
    return null;
  }
}

function fetchLoopbackTargets(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: '/json/list', timeout: 2500 },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          resolve([]);
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(Array.isArray(parsed) ? parsed : []);
          } catch {
            resolve([]);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve([]);
    });
    req.on('error', () => resolve([]));
  });
}

function isEligibleTarget(target) {
  if (!target || target.type !== 'page') return false;
  if (typeof target.webSocketDebuggerUrl !== 'string') return false;
  if (!/^ws:\/\/(?:127\.0\.0\.1|localhost):\d+\//i.test(target.webSocketDebuggerUrl)) return false;
  return typeof target.url === 'string' && /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(target.url);
}

const attached = new Map();
let stopping = false;

function connectAndInject(target, payloadSource) {
  if (typeof globalThis.WebSocket !== 'function') return;
  const key = target.id;
  if (attached.has(key)) return;

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  let seq = 0;

  const entry = { ws, wsUrl: target.webSocketDebuggerUrl };
  attached.set(key, entry);

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not open'));
        return;
      }
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method} timeout`));
      }, 5000);
      pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });

  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(String(event.data || ''));
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(msg.error.message || 'CDP error'));
        else p.resolve(msg.result);
      }
    } catch {}
  });

  const cleanup = () => {
    for (const p of pending.values()) clearTimeout(p.timer);
    pending.clear();
    if (attached.get(key) === entry) attached.delete(key);
  };

  ws.addEventListener('close', cleanup);
  ws.addEventListener('error', cleanup);

  ws.addEventListener('open', async () => {
    try {
      await send('Page.enable').catch(() => {});
      await send('Runtime.enable').catch(() => {});
      await send('Page.addScriptToEvaluateOnNewDocument', { source: payloadSource }).catch(() => {});
      await send('Runtime.evaluate', { expression: payloadSource, returnByValue: false });
    } catch {
      try {
        ws.close();
      } catch {}
    }
  });
}

async function tick() {
  if (stopping) return;
  let payloadSource = '';
  try {
    payloadSource = fs.readFileSync(PAYLOAD_PATH, 'utf8');
  } catch {
    return;
  }
  if (!payloadSource) return;

  const port = readCdpPort();
  if (!port) return;

  const targets = await fetchLoopbackTargets(port);
  const eligible = targets.filter(isEligibleTarget);
  const activeIds = new Set(eligible.map((t) => t.id));

  for (const [id, entry] of attached.entries()) {
    if (!activeIds.has(id)) {
      try {
        entry.ws.close();
      } catch {}
      attached.delete(id);
    }
  }

  for (const target of eligible) {
    const existing = attached.get(target.id);
    if (!existing || existing.wsUrl !== target.webSocketDebuggerUrl) {
      if (existing) {
        try {
          existing.ws.close();
        } catch {}
        attached.delete(target.id);
      }
      connectAndInject(target, payloadSource);
    }
  }
}

const timer = setInterval(() => {
  void tick();
}, POLL_INTERVAL_MS);

void tick();

function shutdown() {
  stopping = true;
  clearInterval(timer);
  for (const entry of attached.values()) {
    try {
      entry.ws.close();
    } catch {}
  }
  attached.clear();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
