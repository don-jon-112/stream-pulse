// Meniru window.electronOverlay supaya halaman /in-game-overlay di VPS tidak perlu diubah
(function () {
  if (window !== window.top) return;
  const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
  window.electronOverlay = {
    isElectron: true,
    setIgnoreMouseEvents: ignore => invoke('set_lock', { locked: !!ignore }),
    toggleLock: () => invoke('toggle_lock'),
    close: () => invoke('close_app'),
    minimize: () => invoke('minimize'),
    onToggleLock: callback => window.__TAURI__.event.listen('overlay-toggle-lock', e => callback(e.payload))
  };
  // Sembunyikan pesan sambutan HUD (server lama masih mengirimnya)
  window.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '#chat-list > .chat-msg:has(#btn-chat-open-channels) { display: none !important; }';
    document.head.append(style);
  });
  // WebView2 tidak mengenal -webkit-app-region, jadi geser jendela ditangani di sini
  window.addEventListener('mousedown', e => {
    if (e.button !== 0 || !e.target.closest) return;
    if (e.target.closest('button, input, select, textarea, a, label')) return;
    for (let el = e.target; el && el !== document.body; el = el.parentElement) {
      const region = getComputedStyle(el).getPropertyValue('app-region') || getComputedStyle(el).getPropertyValue('-webkit-app-region');
      if (region === 'no-drag') return;
      if (region === 'drag') return window.__TAURI__.window.getCurrentWindow().startDragging();
    }
  });
})();
