/* PNGTuber di jendela Subtitle Live: selama subtitle berjalan, suara mikrofon yang sama menggerakkan
   mulut avatar, jadi mini app PNGTuber Mic tidak perlu dibuka. Sensitivitas dan lama tahan adalah
   setelan yang sama dengan di PNGTuber Manager; diubah di salah satu, keduanya ikut. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const box = $('pngOn');
  if (!box) return;
  const PREF = 'streampulse_subtitle_png';
  const subKey = () => localStorage.getItem('streampulse_subtitle_key') || '';

  let socket = null;
  let settings = { threshold: 35, hold: 200 };
  let running = false; // subtitle sedang berjalan
  let mic = null;
  let talking = false;
  let lastLoud = 0;

  const note = text => { $('pngNote').textContent = text; };
  const wanted = () => running && box.checked && !$('pngRow').hidden;

  function showSettings() {
    $('pngThresholdText').textContent = $('pngThreshold').value;
    $('pngHoldText').textContent = $('pngHold').value;
    $('pngMark').style.left = $('pngThreshold').value + '%';
  }

  function applySettings(next) {
    if (!next) return;
    settings = next;
    $('pngThreshold').value = next.threshold;
    $('pngHold').value = next.hold;
    showSettings();
  }

  function save() {
    if (socket?.connected && subKey()) socket.emit('png_talk', { subKey: subKey(), settings: { threshold: settings.threshold, hold: settings.hold } });
  }

  function showLevel(level) {
    $('pngLevel').style.width = level + '%';
    $('pngLevel').style.background = talking ? '#22c55e' : '#64748b';
  }

  function connect() {
    if (socket || !window.io) return;
    socket = window.io();
    // Juga sesudah sambungan putus atau server restart
    socket.on('connect', () => {
      probe();
      if (mic) send();
    });
    socket.on('png_config', view => applySettings(view?.settings));
  }

  // Menanyakan apakah akun ini punya fitur PNGTuber; kalau tidak, centangnya tidak ditampilkan
  function probe() {
    if (!subKey()) { $('pngRow').hidden = true; return; }
    socket.emit('png_talk', { subKey: subKey(), probe: true }, reply => {
      $('pngRow').hidden = !reply?.ok;
      applySettings(reply?.settings);
      update();
    });
  }

  function send(stop) {
    if (socket?.connected && subKey()) socket.emit('png_talk', { subKey: subKey(), talking, stop: stop === true });
  }

  function setTalking(value) {
    if (talking === value) return;
    talking = value;
    send();
    if (mic) note(value ? 'PNGTuber: sedang bicara' : 'PNGTuber: diam');
  }

  // Skala 0..100 yang sama dengan PNGTuber Manager (-60..0 dB)
  function onLevel(rms) {
    const level = Math.max(0, Math.min(100, (20 * Math.log10(rms || 1e-6) + 60) / 60 * 100));
    const loud = level >= settings.threshold;
    const now = performance.now();
    if (loud) lastLoud = now;
    setTalking(loud || (talking && now - lastLoud < settings.hold));
    showLevel(level);
  }

  async function startMic() {
    const current = mic = {};
    try {
      current.stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, autoGainControl: false } });
      current.context = new AudioContext();
      // Worklet berjalan di thread audio, jadi tetap jalan saat jendela di-minimize
      await current.context.audioWorklet.addModule('/js/pngtuber-mic-worklet.js');
      // Sudah dimatikan atau diganti selagi menunggu izin
      if (mic !== current) return release(current);
      const meter = new AudioWorkletNode(current.context, 'mic-level');
      meter.port.onmessage = e => { if (mic === current) onLevel(e.data); };
      current.context.createMediaStreamSource(current.stream).connect(meter);
      meter.connect(current.context.destination); // keluarannya hening; perlu agar worklet diproses
      send(); // mengambil alih dari halaman /pngtuber sebelum kata pertama
      note('PNGTuber: diam');
      // Mulai otomatis tanpa klik: browser menahan suara sampai jendela diklik
      current.context.resume().then(() => { if (mic === current) note('PNGTuber: diam'); });
      if (current.context.state === 'suspended') note('PNGTuber: klik jendela ini supaya mulut avatar bisa bergerak.');
    } catch (e) {
      release(current);
      if (mic !== current) return;
      mic = null;
      note('PNGTuber: mikrofon tidak bisa dibuka.');
    }
  }

  function release(target) {
    target.stream?.getTracks().forEach(track => track.stop());
    if (target.context && target.context.state !== 'closed') target.context.close();
  }

  function stopMic() {
    if (!mic) return;
    release(mic);
    mic = null;
    talking = false;
    send(true);
    showLevel(0);
    note('');
  }

  function update() {
    $('pngControls').hidden = !box.checked;
    if (wanted() && !mic) startMic();
    else if (!wanted()) stopMic();
  }

  box.checked = localStorage.getItem(PREF) === '1';
  box.addEventListener('change', () => {
    localStorage.setItem(PREF, box.checked ? '1' : '0');
    update();
  });
  for (const id of ['pngThreshold', 'pngHold']) {
    // Digeser: langsung terasa; dilepas: disimpan
    $(id).addEventListener('input', () => {
      settings = { ...settings, threshold: Number($('pngThreshold').value), hold: Number($('pngHold').value) };
      showSettings();
    });
    $(id).addEventListener('change', save);
  }
  applySettings(settings);
  $('pngControls').hidden = !box.checked;
  window.addEventListener('subtitle-running', e => {
    running = e.detail === true;
    if (running && socket?.connected) probe();
    update();
  });
  // Baru saja login di jendela ini
  window.addEventListener('subtitle-key', () => socket?.connected && probe());
  document.addEventListener('click', () => mic?.context?.resume?.());
  connect();
})();
