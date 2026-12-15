/* Offline, read-only-safe local theme patcher for Antigravity (dist/preload.js only).
 * Usage: node theme-manager.mjs <status|verify|install|restore> [--path <app-or-asar-path>]
 */
'use strict';

if (process.versions && process.versions.electron) {
  process.noAsar = true;
}

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

export const BEGIN_MARKER = '// BEGIN LOCAL THEME MOD';
export const END_MARKER = '// END LOCAL THEME MOD';
const FUSE_SENTINEL = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isFile(p) {
  try {
    return fs.existsSync(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

export function resolveArchive(customArg) {
  if (customArg) {
    const resolved = path.resolve(customArg);
    if (isFile(resolved)) return resolved;
    const nested = [
      path.join(resolved, 'Contents', 'Resources', 'app.asar'),
      path.join(resolved, 'resources', 'app.asar'),
      path.join(resolved, 'app.asar')
    ].find(isFile);
    if (nested) return nested;
    return resolved;
  }

  const candidates =
    process.platform === 'darwin'
      ? [
          '/Applications/Antigravity.app/Contents/Resources/app.asar',
          path.join(os.homedir(), 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar')
        ]
      : process.platform === 'win32'
        ? [
            ...(process.env.LOCALAPPDATA
              ? [
                  path.join(process.env.LOCALAPPDATA, 'Programs', 'Antigravity', 'resources', 'app.asar'),
                  path.join(process.env.LOCALAPPDATA, 'Programs', 'antigravity', 'resources', 'app.asar')
                ]
              : []),
            ...(process.env.ProgramFiles
              ? [
                  path.join(process.env.ProgramFiles, 'Antigravity', 'resources', 'app.asar'),
                  path.join(process.env.ProgramFiles, 'antigravity', 'resources', 'app.asar')
                ]
              : [])
          ]
        : [
            '/opt/Antigravity/resources/app.asar',
            '/opt/antigravity/resources/app.asar',
            '/usr/lib/antigravity/resources/app.asar',
            path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app.asar')
          ];

  return candidates.find(isFile) || candidates[0] || '';
}

export function parseAsar(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 16 || bytes.readUInt32LE(0) !== 4) {
    throw new Error('Unexpected ASAR format');
  }
  const dataStart = 8 + bytes.readUInt32LE(4);
  const headerLen = bytes.readUInt32LE(12);
  if (dataStart < 16 || dataStart > bytes.length || 16 + headerLen > dataStart) {
    throw new Error('Invalid ASAR header bounds');
  }
  const header = JSON.parse(bytes.subarray(16, 16 + headerLen).toString('utf8'));
  return { header, dataStart };
}

function collectEntries(header) {
  const map = new Map();
  (function walk(tree, prefix) {
    for (const [name, item] of Object.entries(tree.files || {})) {
      const p = prefix ? `${prefix}/${name}` : name;
      if (item.files) walk(item, p);
      else map.set(p, item);
    }
  })(header, '');
  return map;
}

export function readPackedText(bytes, filePath) {
  const { header, dataStart } = parseAsar(bytes);
  const item = collectEntries(header).get(filePath);
  if (!item || item.unpacked || item.link) return null;
  const off = Number(item.offset);
  const size = Number(item.size);
  if (!Number.isFinite(off) || !Number.isFinite(size) || off < 0 || size < 0 || dataStart + off + size > bytes.length) {
    throw new Error(`Invalid entry bounds for ${filePath}`);
  }
  return bytes.subarray(dataStart + off, dataStart + off + size).toString('utf8');
}

export function checkAsarIntegrityFuse(appDir) {
  const exe =
    process.platform === 'win32'
      ? path.join(appDir, 'Antigravity.exe')
      : process.platform === 'darwin'
        ? path.join(appDir, 'Contents', 'Frameworks', 'Electron Framework.framework', 'Electron Framework')
        : path.join(appDir, 'antigravity');

  if (!isFile(exe)) return 'unknown';

  const buf = fs.readFileSync(exe);
  const idx = buf.indexOf(FUSE_SENTINEL);
  if (idx < 0) return 'unknown';

  // Wire format: sentinel + version(1) + count(1) + N ascii '0'/'1' fuse flags
  const offset = idx + FUSE_SENTINEL.length;
  if (offset + 6 >= buf.length) return 'unknown';
  const fuseCount = buf[offset + 1];
  if (fuseCount < 5 || offset + 2 + 4 >= buf.length) return 'unknown';
  const flag = buf[offset + 2 + 4];
  if (flag === 0x31) return 'on';
  if (flag === 0x30) return 'off';
  return 'unknown';
}

export function compilesAsCommonJs(source, filename = 'dist/preload.js') {
  try {
    new vm.Script(`(function (exports, require, module, __filename, __dirname) {${source}\n})`, { filename });
    return true;
  } catch {
    return false;
  }
}

export function stripInjectedBlock(source) {
  const start = source.indexOf(BEGIN_MARKER);
  if (start < 0) return source;
  const end = source.indexOf(END_MARKER, start);
  if (end < 0) return source;
  const before = source.slice(0, start).replace(/\s+$/, '');
  const after = source.slice(end + END_MARKER.length).replace(/^\s+/, '');
  return after ? `${before}\n\n${after}` : before;
}

export function repackAsarWithPreload(original, newPreloadContent) {
  const { header, dataStart } = parseAsar(original);
  const chunks = [];
  let offset = 0;

  function walk(tree, prefix = '') {
    for (const [name, item] of Object.entries(tree.files || {})) {
      const p = prefix ? `${prefix}/${name}` : name;
      if (item.files) {
        walk(item, p);
        continue;
      }
      if (item.unpacked || item.link) continue;
      const off = Number(item.offset);
      const sz = Number(item.size);
      if (!Number.isFinite(off) || !Number.isFinite(sz) || off < 0 || sz < 0 || dataStart + off + sz > original.length) {
        throw new Error(`Invalid entry bounds for ${p}`);
      }
      let content = original.subarray(dataStart + off, dataStart + off + sz);
      if (p === 'dist/preload.js') {
        content = Buffer.from(newPreloadContent, 'utf8');
        const blockSize = item.integrity?.blockSize || 4194304;
        const blocks = [];
        for (let i = 0; i < content.length; i += blockSize) {
          blocks.push(sha256(content.subarray(i, i + blockSize)));
        }
        item.integrity = { algorithm: 'SHA256', hash: sha256(content), blockSize, blocks };
      }
      item.offset = String(offset);
      item.size = content.length;
      offset += content.length;
      chunks.push(content);
    }
  }

  walk(header);

  const jsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const paddedJsonLen = Math.ceil(jsonBuf.length / 4) * 4;
  const headerBuf = Buffer.alloc(16 + paddedJsonLen);
  headerBuf.writeUInt32LE(4, 0);
  headerBuf.writeUInt32LE(8 + paddedJsonLen, 4);
  headerBuf.writeUInt32LE(4 + paddedJsonLen, 8);
  headerBuf.writeUInt32LE(jsonBuf.length, 12);
  jsonBuf.copy(headerBuf, 16);

  return Buffer.concat([headerBuf, ...chunks]);
}

export function getBackupPaths(backupRoot) {
  return {
    dir: backupRoot,
    asar: path.join(backupRoot, 'app.asar.stock.bak'),
    meta: path.join(backupRoot, 'app.asar.stock.json')
  };
}

export function inspectArchive(archivePath, payloadSource) {
  if (!isFile(archivePath)) {
    throw new Error(`app.asar not found at: ${archivePath}`);
  }
  const bytes = fs.readFileSync(archivePath);
  const pkgText = readPackedText(bytes, 'package.json');
  const pkg = JSON.parse(pkgText || '{}');
  const preload = readPackedText(bytes, 'dist/preload.js');
  const appDir = path.dirname(path.dirname(archivePath));
  const fuse = checkAsarIntegrityFuse(appDir);

  const errors = [];
  if (pkg.productName !== 'Antigravity') errors.push('Target app.asar is not Antigravity');
  if (preload === null) errors.push('dist/preload.js is missing from app.asar');
  if (fuse === 'on') errors.push('Electron ASAR integrity fuse is enabled; refusing to patch');

  const alreadyPatched = preload !== null && preload.includes(BEGIN_MARKER);
  if (preload !== null && payloadSource) {
    const cleanPreload = stripInjectedBlock(preload);
    const candidate = `${cleanPreload}\n\n${payloadSource}\n`;
    if (!compilesAsCommonJs(candidate)) {
      errors.push('Patched dist/preload.js failed vm.Script syntax validation');
    }
  }

  return {
    archivePath,
    version: pkg.version || 'unknown',
    sha256: sha256(bytes),
    fuse,
    alreadyPatched,
    errors,
    bytes,
    preload
  };
}

export function installTheme({ archivePath, payloadSource, backupRoot }) {
  const info = inspectArchive(archivePath, payloadSource);
  if (info.errors.length > 0) {
    throw new Error(info.errors.join('; '));
  }

  const backup = getBackupPaths(backupRoot);
  fs.mkdirSync(backup.dir, { recursive: true });

  // Create or refresh stock backup only when archive is currently unpatched.
  if (!info.alreadyPatched) {
    const tmpBak = `${backup.asar}.tmp`;
    fs.writeFileSync(tmpBak, info.bytes);
    if (sha256(fs.readFileSync(tmpBak)) !== info.sha256) {
      fs.rmSync(tmpBak, { force: true });
      throw new Error('Backup SHA-256 verification failed');
    }
    fs.renameSync(tmpBak, backup.asar);
    fs.writeFileSync(
      backup.meta,
      JSON.stringify(
        {
          version: info.version,
          sha256: info.sha256,
          archivePath,
          createdAt: new Date().toISOString()
        },
        null,
        2
      )
    );
  } else if (!isFile(backup.asar) || !isFile(backup.meta)) {
    throw new Error('app.asar is already patched and no stock backup exists; reinstall Antigravity first');
  }

  const cleanPreload = stripInjectedBlock(info.preload);
  const patchedPreload = `${cleanPreload}\n\n${payloadSource}\n`;
  const repacked = repackAsarWithPreload(info.bytes, patchedPreload);

  // Sanity parse before replacing app.asar
  const verifyPreload = readPackedText(repacked, 'dist/preload.js');
  if (!verifyPreload || !verifyPreload.includes(BEGIN_MARKER)) {
    throw new Error('Repacked ASAR verification failed');
  }

  const tmpAsar = `${archivePath}.tmp`;
  fs.writeFileSync(tmpAsar, repacked);
  fs.renameSync(tmpAsar, archivePath);

  return {
    version: info.version,
    backupAsar: backup.asar,
    backupSha256: JSON.parse(fs.readFileSync(backup.meta, 'utf8')).sha256,
    patchedSha256: sha256(repacked)
  };
}

export function restoreTheme({ archivePath, backupRoot }) {
  const backup = getBackupPaths(backupRoot);
  if (!isFile(backup.asar) || !isFile(backup.meta)) {
    throw new Error(`No stock backup found in ${backup.dir}`);
  }
  const meta = JSON.parse(fs.readFileSync(backup.meta, 'utf8'));
  const bakBytes = fs.readFileSync(backup.asar);
  const actualBakHash = sha256(bakBytes);
  if (actualBakHash !== meta.sha256) {
    throw new Error(`Backup checksum mismatch (expected ${meta.sha256}, got ${actualBakHash})`);
  }

  const tmpAsar = `${archivePath}.tmp`;
  fs.writeFileSync(tmpAsar, bakBytes);
  fs.renameSync(tmpAsar, archivePath);

  const restoredHash = sha256(fs.readFileSync(archivePath));
  if (restoredHash !== meta.sha256) {
    throw new Error('Restored app.asar checksum mismatch');
  }

  return { version: meta.version, sha256: restoredHash };
}

export const PLUGIN_ID = 'antigravity-local-themes';
export const SIDECAR_ID = 'antigravity-local-themes/theme-injector';

export function getPluginPaths(home = os.homedir()) {
  const configDir = path.join(home, '.gemini', 'config');
  return {
    configPath: path.join(configDir, 'config.json'),
    pluginDir: path.join(configDir, 'plugins', PLUGIN_ID)
  };
}

function readJsonOrEmpty(filePath) {
  if (!isFile(filePath)) return {};
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Invalid JSON object in ${filePath}`);
  }
  return parsed;
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, filePath);
}

export function installPlugin({ sourceDir = __dirname, home = os.homedir() } = {}) {
  const requiredFiles = [
    'plugin.json',
    'theme-preload.js',
    path.join('sidecars', 'theme-injector', 'sidecar.json'),
    path.join('sidecars', 'theme-injector', 'main.mjs')
  ];
  for (const rel of requiredFiles) {
    if (!isFile(path.join(sourceDir, rel))) {
      throw new Error(`Missing required plugin file: ${rel}`);
    }
  }

  const { configPath, pluginDir } = getPluginPaths(home);
  const optionalFiles = ['README.md'];
  for (const rel of [...requiredFiles, ...optionalFiles]) {
    const src = path.join(sourceDir, rel);
    if (!isFile(src)) continue;
    const dest = path.join(pluginDir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  const config = readJsonOrEmpty(configPath);
  config.plugins = config.plugins && typeof config.plugins === 'object' ? config.plugins : {};
  config.sidecars = config.sidecars && typeof config.sidecars === 'object' ? config.sidecars : {};
  config.plugins[PLUGIN_ID] = { ...(config.plugins[PLUGIN_ID] || {}), enabled: true };
  config.sidecars[SIDECAR_ID] = { ...(config.sidecars[SIDECAR_ID] || {}), enabled: true };
  writeJsonAtomic(configPath, config);

  const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, 'plugin.json'), 'utf8'));
  return {
    pluginId: PLUGIN_ID,
    sidecarId: SIDECAR_ID,
    version: manifest.version || 'unknown',
    pluginDir,
    configPath
  };
}

export function uninstallPlugin({ home = os.homedir() } = {}) {
  const { configPath, pluginDir } = getPluginPaths(home);
  if (fs.existsSync(pluginDir)) {
    fs.rmSync(pluginDir, { recursive: true, force: true });
  }
  if (isFile(configPath)) {
    const config = readJsonOrEmpty(configPath);
    if (config.plugins && Object.hasOwn(config.plugins, PLUGIN_ID)) {
      delete config.plugins[PLUGIN_ID];
    }
    if (config.sidecars && Object.hasOwn(config.sidecars, SIDECAR_ID)) {
      delete config.sidecars[SIDECAR_ID];
    }
    writeJsonAtomic(configPath, config);
  }
  return { pluginId: PLUGIN_ID, removed: true, pluginDir };
}

function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'status';
  const pathFlagIdx = args.indexOf('--path');
  const customPath = pathFlagIdx >= 0 ? args[pathFlagIdx + 1] : undefined;

  const archivePath = resolveArchive(customPath);
  const payloadPath = path.join(__dirname, 'theme-preload.js');
  const payloadSource = isFile(payloadPath) ? fs.readFileSync(payloadPath, 'utf8') : '';
  const backupRoot = path.join(os.homedir(), '.gemini', 'antigravity-local-themes', 'backups');

  if (cmd === 'status' || cmd === 'verify') {
    const info = inspectArchive(archivePath, payloadSource);
    const backup = getBackupPaths(backupRoot);
    const hasBackup = isFile(backup.asar) && isFile(backup.meta);
    const { pluginDir } = getPluginPaths();
    console.log(
      JSON.stringify(
        {
          archivePath: info.archivePath,
          version: info.version,
          sha256: info.sha256,
          fuse: info.fuse,
          patched: info.alreadyPatched,
          hasBackup,
          pluginInstalled: isFile(path.join(pluginDir, 'plugin.json')),
          errors: info.errors
        },
        null,
        2
      )
    );
    if (cmd === 'verify' && info.errors.length > 0) process.exit(1);
    return;
  }

  if (cmd === 'install-plugin') {
    const res = installPlugin();
    console.log('Installed Antigravity Local Themes plugin sidecar successfully:');
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'uninstall-plugin') {
    const res = uninstallPlugin();
    console.log('Uninstalled Antigravity Local Themes plugin sidecar:');
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'install') {
    if (!payloadSource) throw new Error('theme-preload.js not found');
    const res = installTheme({ archivePath, payloadSource, backupRoot });
    console.log('Installed local theme mod successfully:');
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'restore') {
    const res = restoreTheme({ archivePath, backupRoot });
    console.log('Restored stock app.asar successfully (SHA-256 verified):');
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  console.error('Unknown command. Use: status | verify | install-plugin | uninstall-plugin | install | restore');
  process.exit(1);
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  try {
    main();
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}
