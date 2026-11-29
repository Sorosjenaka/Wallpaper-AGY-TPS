(function installWallpaper(initial, mediaPrefix, uploadLimit) {
  if (window.__agyWallpaper) {
    window.__agyWallpaper.update(initial);
    return;
  }
  let state = initial;
  let pending = false;
  let selectedUpload = null;
  let deleteId = null;
  let dock;
  let sidebarDock;
  let surface;
  let transparentChat;
  let clearNodes = [];
  let hasSurface = false;
  let current;
  let composer;
  let shownTitle;
  const tpsFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
  const contextFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const make = (name, attributes = {}, text) => {
    const node = document.createElement(name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, callback, className = '') => {
    const el = make('button', { type: 'button', class: className }, text);
    el.addEventListener('click', event => { if (event.isTrusted) callback(); });
    return el;
  };

  const layer = make('div', { id: 'agy-wallpaper-layer', 'aria-hidden': 'true' });
  const video = make('video', { playsinline: '', loop: '', muted: '', preload: 'metadata', tabindex: '-1' });
  video.muted = true;
  layer.append(video);
  const meter = make('div', { id: 'agy-tps-meter', 'aria-label': 'TPS dan konteks' });
  const tps = make('span');
  const context = make('span');
  meter.append(tps, context);
  const aura = make('div', { class: 'aw-aura-fx', 'aria-hidden': 'true' });
  const svg = (tag, attrs) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  const crest = svg('svg', { viewBox: '0 0 220 85', class: 'aw-aura-crest', focusable: 'false' });
  crest.append(
    svg('path', { class: 'aw-aura-flame', d: 'M23 65Q43 61 53 47Q57 54 54 59Q73 54 76 38Q85 46 84 54Q97 50 101 29Q114 37 114 43Q132 31 129 14Q150 30 145 44Q160 42 160 30Q170 38 167 52Q179 48 183 37Q194 47 187 59Q199 59 207 54Q204 65 189 69Z' }),
    svg('path', { class: 'aw-aura-flame-core', d: 'M55 66Q78 60 84 53Q86 61 96 57Q110 51 113 44Q122 51 119 54Q139 49 136 40Q153 47 150 56Q166 57 176 48Q177 58 170 61L190 65Z' }),
    svg('path', { class: 'aw-aura-arc', d: 'M76 65C92 43 193 26 211 45C228 63 148 84 114 76' }),
    svg('path', { class: 'aw-aura-arc aw-aura-arc-secondary', d: 'M91 75C116 87 214 68 213 52C213 43 180 43 171 46' }),
    svg('path', { class: 'aw-aura-stars', d: 'M103 27l3 5-3 5-3-5z M155 11l2 4-2 4-2-4z M175 22l4 6-4 6-4-6z M196 31l2 3-2 3-2-3z M60 41l2 3-2 3-2-3z M123 20l1 3-1 3-1-3z M193 73l2 3-2 3-2-3z' }),
  );
  aura.append(crest, make('span', { class: 'aw-aura-rail' }));
  const controls = make('div', { id: 'agy-wallpaper-controls', hidden: '' });
  const dialog = make('dialog', { 'aria-labelledby': 'agy-wallpaper-title' });
  const title = make('h2', { id: 'agy-wallpaper-title' }, 'Tema wallpaper');
  const list = make('ul', { class: 'aw-list' });
  const maxSize = `${uploadLimit / 1_000_000} MB`;
  const hint = make('p', { class: 'aw-hint' }, `GIF, MP4, atau WebM hingga ${maxSize}.`);
  const status = make('p', { class: 'aw-status', role: 'status' });
  const picker = make('input', { type: 'file', accept: '.gif,.mp4,.webm', hidden: '' });
  const open = button('Tema', () => {
    if (dialog.open) dialog.close();
    else {
      dialog.show();
      open.setAttribute('aria-expanded', 'true');
    }
  }, 'aw-trigger');
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-expanded', 'false');
  const close = button('Minimalkan', () => dialog.close(), 'aw-neutral');
  const upload = button('Unggah tema', () => picker.click(), 'aw-primary');
  const disable = button('Matikan wallpaper', () => send({ action: 'select', id: null }), 'aw-neutral');
  const header = make('div', { class: 'aw-header' });
  const footer = make('div', { class: 'aw-footer' });
  const auraRow = make('div', { class: 'aw-aura-picker' });
  const auraLabel = make('label', { for: 'agy-aura-preset' }, 'Efek Aura');
  const auraSelect = make('select', { id: 'agy-aura-preset' });
  for (const [value, label] of [['off', 'Mati'], ['volt', 'Volt · Ungu listrik']]) {
    auraSelect.append(make('option', { value }, label));
  }
  auraSelect.addEventListener('change', event => {
    if (!event.isTrusted) return;
    if (pending) auraSelect.value = state.aura || 'off';
    else send({ action: 'aura', preset: auraSelect.value });
  });
  auraRow.append(auraLabel, auraSelect);
  header.append(title, close);
  footer.append(upload, disable);
  dialog.append(header, list, footer, hint, auraRow, status, picker);
  controls.append(open, dialog);
  document.body.append(controls);
  dialog.addEventListener('close', () => {
    open.setAttribute('aria-expanded', 'false');
    deleteId = null;
    renderList();
    open.focus();
  });
  controls.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog.open) { dialog.close(); event.stopPropagation(); }
  });

  function send(command) {
    if (pending) return;
    pending = true;
    status.textContent = command.action === 'import' ? 'Menyiapkan animasi…' : 'Menyimpan…';
    renderList();
    window.agyWallpaperCommand(JSON.stringify(command));
  }

  picker.addEventListener('change', event => {
    if (!event.isTrusted) return;
    const file = picker.files[0];
    picker.value = '';
    if (!file || pending) return;
    if (file.size > uploadLimit) {
      status.textContent = `Ukuran file melebihi ${maxSize}.`;
      return;
    }
    selectedUpload = file;
    send({ action: 'import' });
  });

  function renderList() {
    list.replaceChildren();
    if (!state.themes.length) list.append(make('li', { class: 'aw-empty' }, 'Belum ada tema.'));
    for (const theme of state.themes) {
      const row = make('li', { class: 'aw-row' });
      const label = make('span', { class: 'aw-name', title: theme.name }, theme.name);
      const use = button(theme.id === state.active ? 'Aktif' : 'Pakai',
        () => send({ action: 'select', id: theme.id }), 'aw-neutral');
      use.disabled = pending || theme.id === state.active;
      use.setAttribute('aria-label', (theme.id === state.active ? 'Tema aktif ' : 'Pakai ') + theme.name);
      const remove = button(theme.id === deleteId ? 'Konfirmasi hapus' : 'Hapus', () => {
        if (theme.id === deleteId) {
          send({ action: 'remove', id: theme.id });
        } else {
          deleteId = theme.id;
          status.textContent = 'Klik Konfirmasi hapus untuk menghapus salinan tema.';
          renderList();
          list.querySelector('[data-awaiting-delete]')?.focus();
        }
      }, 'aw-delete');
      remove.disabled = pending;
      remove.setAttribute('aria-label', remove.textContent + ' ' + theme.name);
      if (theme.id === deleteId) remove.setAttribute('data-awaiting-delete', '');
      row.append(label, use, remove);
      list.append(row);
    }
    upload.disabled = pending;
    disable.disabled = pending || state.active === null;
    // Keep focus on the select while an Aura save is pending.
    if (!pending) auraSelect.value = state.aura || 'off';
  }

  function locateDock() {
    if (dock?.isConnected && controls.parentElement === sidebarDock
        && sidebarDock.clientWidth >= 112 && dock.getClientRects().length) return;
    dock?.classList.remove('aw-settings-for-theme');
    sidebarDock?.classList.remove('aw-theme-sidebar');
    dock = null;
    sidebarDock = null;
    for (const sidebar of document.querySelectorAll('[class~="bg-sidebar"]')) {
      if (sidebar.clientWidth < 112) continue;
      const settings = [...sidebar.querySelectorAll('button,[role="button"],a')].find(element => {
        const name = element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent;
        return /^(Settings|Pengaturan)$/i.test(name.trim()) && element.getClientRects().length;
      });
      if (!settings) continue;
      dock = settings;
      sidebarDock = sidebar;
      dock.classList.add('aw-settings-for-theme');
      sidebarDock.classList.add('aw-theme-sidebar');
      sidebarDock.append(controls);
      controls.hidden = false;
      return;
    }
    if (dialog.open) dialog.close();
    controls.hidden = true;
  }

  function refreshSurfaces() {
    const nextComposer = document.querySelector(
      '[id="antigravity.agentSidePanelInputBox"], [data-testid="antigravity.agentSidePanelInputBox"]',
    );
    if (composer !== nextComposer || meter.parentElement !== nextComposer) {
      composer?.classList.remove('aw-composer-anchor');
      composer?.removeAttribute('data-aw-aura');
      composer = nextComposer;
      if (composer) {
        if (getComputedStyle(composer).position === 'static') composer.classList.add('aw-composer-anchor');
        composer.append(meter);
      } else {
        meter.remove();
      }
    }
    const preset = state.aura;
    if (composer && preset === 'volt') {
      if (composer.dataset.awAura !== preset) composer.dataset.awAura = preset;
      if (aura.parentElement !== composer) composer.append(aura);
    } else {
      composer?.removeAttribute('data-aw-aura');
      aura.remove();
    }
    meter.hidden = Boolean(composer?.querySelector(
      ':is(#ag-prism-pulse-bar, #ag-pulse-status-bar, [data-ag-prism-pulse-bar]):not([hidden], [data-layout="blocked"], [data-ag-prism-hidden="1"])',
    ));
    if (shownTitle !== conversationTitle()) showTps(conversationTitle(), null);
    let chat = composer?.parentElement;
    while (chat && chat !== document.body && chat.offsetHeight < innerHeight * 0.55) chat = chat.parentElement;
    if (chat === document.body || chat?.parentElement === document.body) chat = null;
    const next = chat?.parentElement || document.querySelector('.agy-inset-shell');
    if (surface !== next) {
      surface?.classList.remove('aw-pane');
      surface = next;
      if (surface) {
        surface.classList.add('aw-pane');
        surface.prepend(layer);
      } else {
        layer.remove();
      }
    }
    if (chat !== transparentChat) {
      for (const node of clearNodes) node.classList.remove('aw-clear');
      transparentChat = chat;
      clearNodes = [];
      for (let node = chat; node && node !== surface && node !== document.body; node = node.parentElement) {
        node.classList.add('aw-clear');
        clearNodes.push(node);
      }
    }
    const active = Boolean(surface);
    document.body.classList.toggle('aw-wallpaper-active', active);
    layer.hidden = !active || !state.active;
    if (active !== hasSurface) {
      hasSurface = active;
      playWhenVisible();
    }
  }

  function conversationTitle() {
    return !document.hidden && !meter.hidden && composer?.isConnected ? document.title.trim() : null;
  }

  function showTps(title, value) {
    if (conversationTitle() !== title) return;
    shownTitle = title;
    const speed = Number.isFinite(value?.tps) && value.tps > 0
      ? (value.estimated ? '≈' : '') + tpsFormat.format(value.tps) + ' tok/s' : 'TPS —';
    const size = Number.isFinite(value?.context) && value.context > 0
      ? contextFormat.format(value.context) : '—';
    if (tps.textContent !== speed) tps.textContent = speed;
    if (context.textContent !== 'Konteks ' + size) context.textContent = 'Konteks ' + size;
    meter.dataset.writing = Boolean(value?.writing);
    meter.title = value?.writing ? 'Model sedang menghasilkan respons' : 'Pengukuran respons terakhir';
  }

  function playWhenVisible() {
    if (!current || !hasSurface || document.hidden) { video.pause(); return; }
    if (video.readyState === 0) video.load();
    video.play().catch(() => {});
  }

  function update(next, message = '', complete = true) {
    state = next;
    if (complete) {
      pending = false;
      selectedUpload = null;
      deleteId = null;
      status.textContent = message;
    }
    renderList();
    locateDock();
    refreshSurfaces();
    if (current !== state.active) {
      current = state.active;
      if (current) {
        video.src = mediaPrefix + current + '.webm';
        video.load();
      } else {
        video.removeAttribute('src');
        video.load();
      }
      playWhenVisible();
    }
  }

  document.addEventListener('visibilitychange', playWhenVisible);
  const timer = setInterval(() => {
    if (document.hidden) return;
    locateDock();
    refreshSurfaces();
    playWhenVisible();
  }, 1200);
  window.__agyWallpaper = {
    update,
    takeUpload: () => {
      const file = selectedUpload;
      selectedUpload = null;
      return file;
    },
    conversationTitle,
    showTps,
    report: () => ({
      active: current,
      attached: hasSurface,
      surfaceFound: Boolean(surface),
      layerRect: (() => { const r = layer.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })(),
      videoLoaded: video.readyState,
      videoPaused: video.paused,
      videoDuration: video.duration,
      videoError: video.error && video.error.code,
      coversChat: hasSurface && surface ? layer.offsetHeight >= surface.clientHeight - 1 : false,
      docked: !controls.hidden && controls.parentElement === sidebarDock,
      minimized: !dialog.open,
      visible: !document.hidden,
      playing: !video.paused && video.readyState >= 2,
      sourceWidth: video.videoWidth,
      frames: video.getVideoPlaybackQuality().totalVideoFrames,
      dropped: video.getVideoPlaybackQuality().droppedVideoFrames,
      currentTime: video.currentTime,
      error: video.error?.code ?? null,
    }),
    dispose: () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', playWhenVisible);
      video.pause();
      layer.remove();
      controls.remove();
      meter.remove();
      aura.remove();
      composer?.removeAttribute('data-aw-aura');
      composer?.classList.remove('aw-composer-anchor');
      dock?.classList.remove('aw-settings-for-theme');
      sidebarDock?.classList.remove('aw-theme-sidebar');
      surface?.classList.remove('aw-pane');
      for (const node of clearNodes) node.classList.remove('aw-clear');
      document.body.classList.remove('aw-wallpaper-active');
      delete window.__agyWallpaper;
    },
  };
  update(initial);
})
