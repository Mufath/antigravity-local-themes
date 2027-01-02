import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  BEGIN_MARKER,
  END_MARKER,
  PLUGIN_ID,
  SIDECAR_ID,
  compilesAsCommonJs,
  getPluginPaths,
  installPlugin,
  installTheme,
  parseAsar,
  readPackedText,
  restoreTheme,
  stripInjectedBlock,
  uninstallPlugin
} from '../theme-manager.mjs';
import {
  DEFAULT_PREFS,
  buildInjectedScript,
  readSavedPrefs,
  sanitizePrefs,
  writeSavedPrefs
} from '../sidecars/theme-injector/main.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAYLOAD = fs.readFileSync(path.join(__dirname, '..', 'theme-preload.js'), 'utf8');

function buildSyntheticAsar(files) {
  const header = { files: {} };
  const chunks = [];
  let offset = 0;

  function addEntry(tree, parts, buf) {
    const [head, ...rest] = parts;
    if (rest.length === 0) {
      tree[head] = { offset: String(offset), size: buf.length };
      offset += buf.length;
      chunks.push(buf);
      return;
    }
    tree[head] = tree[head] || { files: {} };
    addEntry(tree[head].files, rest, buf);
  }

  for (const [filePath, content] of Object.entries(files)) {
    addEntry(header.files, filePath.split('/'), Buffer.from(content, 'utf8'));
  }

  const jsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const paddedLen = Math.ceil(jsonBuf.length / 4) * 4;
  const headerBuf = Buffer.alloc(16 + paddedLen);
  headerBuf.writeUInt32LE(4, 0);
  headerBuf.writeUInt32LE(8 + paddedLen, 4);
  headerBuf.writeUInt32LE(4 + paddedLen, 8);
  headerBuf.writeUInt32LE(jsonBuf.length, 12);
  jsonBuf.copy(headerBuf, 16);

  return Buffer.concat([headerBuf, ...chunks]);
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

test('theme-preload.js compiles cleanly as CommonJS', () => {
  assert.equal(compilesAsCommonJs(PAYLOAD), true);
  assert.ok(PAYLOAD.includes(BEGIN_MARKER));
  assert.ok(PAYLOAD.includes(END_MARKER));
  assert.match(PAYLOAD, /theme:\s*'off'/);
  assert.ok(PAYLOAD.includes('__agyLocalThemeInitialPrefs'));
  assert.ok(PAYLOAD.includes('__agyLocalThemeSavePrefs'));
  assert.ok(PAYLOAD.includes('Save Theme'));
});

test('sidecar prefs persistence defaults to off, sanitizes input, and builds bootstrap script', () => {
  assert.equal(DEFAULT_PREFS.theme, 'off');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-prefs-test-'));
  const prefsPath = path.join(tmpDir, 'prefs.json');
  try {
    assert.equal(readSavedPrefs(prefsPath), null);

    const written = writeSavedPrefs(
      {
        theme: 'blackhole-eclipse',
        opacity: 2.5,
        speed: 0.01,
        fps: 144,
        animatedBorder: false,
        showBadge: true,
        extraField: 'ignored'
      },
      prefsPath
    );

    assert.deepEqual(written, {
      theme: 'blackhole-eclipse',
      opacity: 1.0,
      speed: 0.2,
      fps: 30,
      animatedBorder: false,
      showBadge: true
    });
    assert.deepEqual(readSavedPrefs(prefsPath), written);

    const sanitizedInvalid = sanitizePrefs({ theme: 'unknown-theme' });
    assert.equal(sanitizedInvalid.theme, 'off');

    const withBootstrap = buildInjectedScript('console.log(1);', written);
    assert.ok(withBootstrap.startsWith('window.__agyLocalThemeInitialPrefs = '));
    assert.ok(withBootstrap.includes('"blackhole-eclipse"'));
    assert.ok(withBootstrap.endsWith('console.log(1);'));

    assert.equal(buildInjectedScript('console.log(1);', null), 'console.log(1);');

    fs.writeFileSync(prefsPath, '{invalid-json', 'utf8');
    assert.equal(readSavedPrefs(prefsPath), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('installTheme creates verified backup, patches preload.js only, and restoreTheme restores byte-for-byte', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-theme-test-'));
  try {
    const resourcesDir = path.join(tmpDir, 'resources');
    fs.mkdirSync(resourcesDir, { recursive: true });
    const archivePath = path.join(resourcesDir, 'app.asar');
    const backupRoot = path.join(tmpDir, 'backups');

    const origMain = '"use strict"; console.log("main");';
    const origPreload = '"use strict"; const x = 1;';
    const origPkg = JSON.stringify({ productName: 'Antigravity', version: '2.39.0', main: 'dist/main.js' });

    const stockBuf = buildSyntheticAsar({
      'package.json': origPkg,
      'dist/main.js': origMain,
      'dist/preload.js': origPreload
    });
    const stockHash = sha256(stockBuf);
    fs.writeFileSync(archivePath, stockBuf);

    // 1. Install
    const res = installTheme({ archivePath, payloadSource: PAYLOAD, backupRoot });
    assert.equal(res.version, '2.39.0');
    assert.equal(res.backupSha256, stockHash);

    const patchedBytes = fs.readFileSync(archivePath);
    assert.equal(readPackedText(patchedBytes, 'dist/main.js'), origMain);
    const patchedPreload = readPackedText(patchedBytes, 'dist/preload.js');
    assert.ok(patchedPreload.startsWith(origPreload));
    assert.ok(patchedPreload.includes(BEGIN_MARKER));
    assert.equal(compilesAsCommonJs(patchedPreload), true);

    // 2. Re-install is idempotent (does not duplicate payload or overwrite stock backup)
    const res2 = installTheme({ archivePath, payloadSource: PAYLOAD, backupRoot });
    assert.equal(res2.backupSha256, stockHash);
    const rePatchedPreload = readPackedText(fs.readFileSync(archivePath), 'dist/preload.js');
    assert.equal(rePatchedPreload.split(BEGIN_MARKER).length, 2);
    assert.equal(stripInjectedBlock(rePatchedPreload), origPreload);

    // 3. Restore returns exact stock bytes
    const restored = restoreTheme({ archivePath, backupRoot });
    assert.equal(restored.sha256, stockHash);
    assert.equal(sha256(fs.readFileSync(archivePath)), stockHash);
    assert.doesNotThrow(() => parseAsar(fs.readFileSync(archivePath)));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('installPlugin and uninstallPlugin manage plugin sidecar and preserve existing config.json entries', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-plugin-test-'));
  try {
    const { configPath, pluginDir } = getPluginPaths(fakeHome);
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(
      configPath,
      JSON.stringify({
        plugins: { 'other-plugin': { enabled: true } },
        sidecars: { 'other-plugin/worker': { enabled: true } },
        userSettings: { customFlag: 42 }
      }),
      'utf8'
    );

    const installed = installPlugin({ sourceDir: path.join(__dirname, '..'), home: fakeHome });
    assert.equal(installed.pluginId, PLUGIN_ID);
    assert.equal(installed.sidecarId, SIDECAR_ID);
    assert.ok(fs.existsSync(path.join(pluginDir, 'plugin.json')));
    assert.ok(fs.existsSync(path.join(pluginDir, 'theme-preload.js')));
    assert.ok(fs.existsSync(path.join(pluginDir, 'sidecars', 'theme-injector', 'sidecar.json')));
    assert.ok(fs.existsSync(path.join(pluginDir, 'sidecars', 'theme-injector', 'main.mjs')));

    const cfgAfterInstall = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(cfgAfterInstall.plugins['other-plugin'].enabled, true);
    assert.equal(cfgAfterInstall.plugins[PLUGIN_ID].enabled, true);
    assert.equal(cfgAfterInstall.sidecars[SIDECAR_ID].enabled, true);
    assert.equal(cfgAfterInstall.userSettings.customFlag, 42);

    const removed = uninstallPlugin({ home: fakeHome });
    assert.equal(removed.removed, true);
    assert.equal(fs.existsSync(pluginDir), false);

    const cfgAfterUninstall = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(cfgAfterUninstall.plugins['other-plugin'].enabled, true);
    assert.equal(Object.hasOwn(cfgAfterUninstall.plugins, PLUGIN_ID), false);
    assert.equal(Object.hasOwn(cfgAfterUninstall.sidecars, SIDECAR_ID), false);
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});
