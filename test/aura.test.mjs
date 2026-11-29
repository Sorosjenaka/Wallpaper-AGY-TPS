import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { test } from 'node:test';

test('Aura defaults to off and persists independently of wallpaper', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agy-aura-'));
  const env = process.platform === 'darwin' ? 'HOME' : 'LOCALAPPDATA';
  const original = process.env[env];
  process.env[env] = root;
  try {
    const { loadThemes, changeTheme, currentThemes } = await import('../launcher/themes.mjs');
    const { kitFolder } = await import('../launcher/paths.mjs');
    const isolated = relative(root, kitFolder);
    assert.ok(isolated && !isolated.startsWith('..') && !isAbsolute(isolated));
    const folder = join(kitFolder, 'themes');
    const stateFile = join(folder, 'themes.json');
    const id = '12345678-1234-1234-1234-123456789abc';
    const themes = [{ id, name: 'Test wallpaper' }];
    await mkdir(folder, { recursive: true });
    await writeFile(stateFile, JSON.stringify({ themes, active: id }));

    assert.deepEqual(await loadThemes(), { themes, active: id, aura: 'off' });
    await changeTheme({ action: 'aura', preset: 'volt' });
    assert.deepEqual(await loadThemes(), { themes, active: id, aura: 'volt' });
    await assert.rejects(changeTheme({ action: 'aura', preset: 'ember' }), /Preset aura/);
    assert.equal(JSON.parse(await readFile(stateFile, 'utf8')).aura, 'volt');

    await changeTheme({ action: 'select', id: null });
    assert.deepEqual(currentThemes(), { themes, active: null, aura: 'volt' });
    await changeTheme({ action: 'select', id });
    assert.deepEqual(currentThemes(), { themes, active: id, aura: 'volt' });
    await changeTheme({ action: 'remove', id });
    assert.deepEqual(await loadThemes(), { themes: [], active: null, aura: 'volt' });
    await changeTheme({ action: 'aura', preset: 'off' });
    assert.equal((await loadThemes()).aura, 'off');
    await writeFile(stateFile, JSON.stringify({ themes: [], active: null, aura: 'unknown' }));
    assert.equal((await loadThemes()).aura, 'off');
  } finally {
    if (original === undefined) delete process.env[env];
    else process.env[env] = original;
    await rm(root, { force: true, recursive: true });
  }
});
