import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { installPrism } from '../scripts/prism.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));

test('bundled Prism installs and preserves preferences unless Classic is requested', async t => {
  const root = await mkdtemp(join(tmpdir(), 'agy-prism-install-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const kit = join(root, 'Kit Data');
  const host = join(root, 'host', '.gemini', 'config');
  const target = join(host, 'plugins', 'obsidian-prism');
  const config = join(target, 'config.json');
  const read = async file => JSON.parse(await readFile(file, 'utf8'));
  await mkdir(kit);

  await installPrism(repo, host, kit);
  assert.equal((await read(join(target, 'plugin.json'))).version, '1.0.8-beta.2');
  const initial = await read(config);
  assert.equal(initial.homeLayout, 'classic');
  assert.equal(initial.homeMode, 'classic');
  assert.equal(initial.mascot, 'crab');
  assert.equal(initial.telemetryModule, 'on');
  for (const file of ['sidecars/daemon/main.mjs', 'vendor/effort-slider/upstream-client.js']) {
    assert.match(await readFile(join(target, file), 'utf8'), /^\/\/ Modified by 0XSoros /);
  }
  await assert.rejects(readFile(join(target, 'repo-meta.json')), { code: 'ENOENT' });

  const preferences = { ...initial, homeLayout: 'studio', homeMode: 'studio', mascot: 'off', targetFps: '60' };
  await writeFile(config, JSON.stringify(preferences));
  await installPrism(repo, host, kit);
  assert.deepEqual(await read(config), preferences);
  await installPrism(repo, host, kit, { classic: true });
  assert.deepEqual(await read(config), { ...initial, targetFps: '60' });
  assert.deepEqual(await readdir(kit), []);
});

test('rejects a changed source archive without leaving a partial install', async t => {
  const root = await mkdtemp(join(tmpdir(), 'agy-prism-checksum-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const archiveDir = join(root, 'prism');
  const host = join(root, 'host');
  await mkdir(archiveDir);
  await writeFile(join(archiveDir, 'obsidian-prism-7cc059d.tar.gz'), 'not the original bundle');

  await assert.rejects(installPrism(root, host, root), /Checksum bundel Prism tidak cocok/);
  assert.deepEqual(await readdir(root), ['prism']);
});
