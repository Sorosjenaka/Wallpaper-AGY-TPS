import { spawnSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { lstat, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

export const prismName = 'obsidian-prism';
export const prismSidecar = 'obsidian-prism/daemon';
const tag = 'v1.0.8-beta.2';
const sourceArchive = 'obsidian-prism-7cc059d.tar.gz';
const archiveSha256 = 'baa68abc0535c02220a7d34d626f656271b1a943ba59373ce315bcd379446444';
const patchedPaths = ['vendor/effort-slider/upstream-client.js', 'sidecars/daemon/main.mjs'];
const require = createRequire(import.meta.url);
const classicAppearance = {
  palette: 'obsidian', homeLayout: 'classic', homeMode: 'classic', mascot: 'crab',
  composerRestyle: true, composer: 'on', telemetryModule: 'on', effortSliderModule: 'on',
  sidebarRestyle: false, sidebar: 'off',
};

function git(cwd, ...args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 120000 });
  if (result.error) throw new Error(`Git: ${result.error.message}`);
  return result;
}

function normalize(text) {
  return text.replaceAll('\r\n', '\n');
}

async function replaceText(file, contents) {
  const pending = `${file}.${process.pid}.tmp`;
  try {
    await writeFile(pending, contents, { flag: 'wx', mode: 0o600 });
    await rename(pending, file);
  } finally {
    await rm(pending, { force: true });
  }
}

async function preparePrismSource(repo, staging) {
  const archive = await readFile(join(repo, 'prism', sourceArchive)).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    throw new Error(`Bundel ${sourceArchive} tidak ditemukan. Perbarui checkout Wallpaper-AGY-TPS.`);
  });
  if (hash('sha256', archive) !== archiveSha256) {
    throw new Error('Checksum bundel Prism tidak cocok. Gunakan file asli dari repositori Wallpaper-AGY-TPS.');
  }
  const extracted = spawnSync('tar', ['-xzf', '-', '-C', staging], {
    input: archive, encoding: 'utf8', windowsHide: true, timeout: 60000,
  });
  if (extracted.status !== 0) {
    throw new Error(`Gagal mengekstrak bundel Prism dengan tar. ${extracted.error?.message || extracted.stderr?.trim() || ''}`);
  }
  const source = join(staging, prismName);
  const originals = new Map();
  for (const path of patchedPaths) originals.set(path, normalize(await readFile(join(source, path), 'utf8')));
  const applied = git(source, 'apply', join(repo, 'prism', 'reasoning-effort.patch'));
  if (applied.status !== 0) throw new Error(`Patch Prism gagal diterapkan. ${applied.stderr?.trim() || ''}`);
  return { source, originals };
}

async function applyClassicAppearance(target) {
  const file = join(target, 'config.json');
  const info = await lstat(file).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (info && !info.isFile()) throw new Error('File pengaturan Prism tidak dikenali.');
  const preferences = info ? JSON.parse(await readFile(file, 'utf8')) : {};
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
    throw new Error('Format pengaturan Prism tidak dikenali.');
  }
  if (Object.entries(classicAppearance).some(([key, value]) => preferences[key] !== value)) {
    await replaceText(file, JSON.stringify({ ...preferences, ...classicAppearance }, null, 2) + '\n');
  }
}

export async function installPrism(repo, configDir, kitFolder, { classic = false } = {}) {
  const staging = await mkdtemp(join(kitFolder, '.prism-source-'));
  try {
    const { source, originals } = await preparePrismSource(repo, staging);
    await installPreparedPrism(source, originals, configDir, classic);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

async function installPreparedPrism(source, originals, configDir, classic) {
  const target = join(configDir, 'plugins', prismName);
  const manifest = join(target, 'plugin.json');
  const targetDir = await lstat(target).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (targetDir) {
    if (!targetDir.isDirectory() || !existsSync(manifest)) {
      throw new Error('Direktori plugin Prism yang sudah ada tidak dikenali.');
    }
    const installed = JSON.parse(await readFile(manifest, 'utf8'));
    if (installed.name !== prismName || `v${installed.version}` !== tag) {
      throw new Error(`Patch mendukung Obsidian Prism ${tag}. Versi yang sudah terpasang perlu dipertahankan atau disesuaikan dahulu.`);
    }
    const changes = [];
    for (const path of patchedPaths) {
      const file = join(target, path);
      if (!(await lstat(file)).isFile()) throw new Error(`File Prism tidak dikenali: ${path}.`);
      const current = normalize(await readFile(file, 'utf8'));
      const patched = await readFile(join(source, path), 'utf8');
      if (current === normalize(patched)) continue;
      const withoutNotice = normalize(patched).replace(/^\/\/ Modified by 0XSoros on .* for the Wallpaper-AGY-TPS integration\.\n/, '');
      if (current !== originals.get(path) && current !== withoutNotice) {
        throw new Error(`File Prism sudah memiliki modifikasi lain: ${path}.`);
      }
      changes.push({ file, patched });
    }
    for (const { file, patched } of changes) await replaceText(file, patched);
  } else {
    const defaults = JSON.parse(await readFile(join(source, 'config.example.json'), 'utf8'));
    Object.assign(defaults, {
      ...classicAppearance, language: 'en', lang: 'en', motionLevel: 'ultra', targetFps: '120',
      thoughtTranslate: 'off', omniModule: 'off', autoUpdate: 'off', autoArchiveOnExit: false,
      hostLocalization: 'off',
    });
    await replaceText(join(source, 'config.json'), JSON.stringify(defaults, null, 2) + '\n');
    const { installPlugin } = require(join(source, 'tools', 'install-plugin.cjs'));
    await installPlugin({
      sourceDir: source, targetDir: target, hostConfigDir: configDir,
      startDaemon: false, syncShortcuts: false, deferRelaunchPrompt: true,
      createLauncher: false, cleanLegacySibling: false,
    });
    // The upstream installer links its source directory for Git updates. This
    // directory is temporary; Kit installations are updated through the Kit.
    await rm(join(target, 'repo-meta.json'), { force: true });
  }
  if (classic) await applyClassicAppearance(target);
  const sidecar = join(target, 'sidecars', 'daemon', 'sidecar.json');
  const config = JSON.parse(await readFile(sidecar, 'utf8'));
  // The Kit owns the launch sequence. Prism only attaches to the current app.
  config.env = { ...config.env, PRISM_DISABLE_SHORTCUT_SYNC: '1', PRISM_NO_RELAUNCH_PROMPT: '1' };
  await replaceText(sidecar, JSON.stringify(config, null, 2) + '\n');
  await writeFile(join(target, '.kit-hide-storage-popup'), '', { mode: 0o600 });
}
