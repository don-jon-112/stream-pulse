/* Subtitle live: suara mikrofon -> teks -> overlay OBS. Server hanya meneruskan teks.
   Dipakai halaman /subtitle (akun user), jendela mik, dan tab uji coba di panel admin. */
(function () {
  'use strict';
  // Elemen yang tidak ada di halaman (misalnya di jendela mik) diganti pengganti kosong
  const stubs = {};
  const $ = id => document.getElementById(id) || (stubs[id] ||= document.createElement('input'));
  if (!document.getElementById('tabSubtitle')) return;
  const micPage = document.body.hasAttribute('data-mic-page');
  const userPage = document.body.hasAttribute('data-subtitle-user');
  const token = () => (userPage ? localStorage.getItem('streampulse_user_token') : sessionStorage.getItem('streampulse_admin_token')) || '';
  // Dipakai juga oleh subtitle-style.js
  const api = window.subtitleApi = {
    base: userPage ? '/api/subtitle' : '/api/admin/subtitle',
    token,
    headers: () => ({ [userPage ? 'x-user-token' : 'x-admin-key']: token() }),
    startNow: userPage // halaman user tidak punya menu tab: langsung dimuat
  };
  const authKey = () => micPage ? localStorage.getItem('streampulse_subtitle_key') : token();

  const NO_SUPPORT = 'Browser ini tidak mendukung pengenalan suara. Buka di Chrome atau Edge.';
  const ERRORS = {
    'not-allowed': 'Izin mikrofon ditolak. Izinkan mikrofon untuk halaman ini lalu klik Mulai lagi.',
    'service-not-allowed': 'Browser menolak layanan pengenal suara. Coba Chrome atau Edge.',
    'audio-capture': 'Mikrofon tidak ditemukan.',
    'network': 'Tidak bisa menghubungi layanan pengenal suara. Cek internet.',
    'language-not-supported': 'Bahasa ini tidak didukung browser Anda.'
  };

  // Pengenal suara Firefox (model lokal) belum didukung: unduhannya besar dan hasilnya belum layak
  const engine = () => /Firefox\//.test(navigator.userAgent) ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
  const loggedIn = () => !!authKey();
  let recognition = null;
  let wanted = false;
  let speechStartedAt = 0;
  let words = 0, restarts = 0, hiddenResults = 0, hideTimer = null;
  const delays = [];

  function setStatus(text, isError) {
    $('subStatus').textContent = text;
    $('subStatus').style.color = isError ? 'var(--danger-text)' : 'var(--ink)';
  }

  function show(finalText, interimText) {
    $('subFinal').textContent = finalText;
    $('subInterim').textContent = interimText;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { $('subFinal').textContent = ''; $('subInterim').textContent = ''; }, 5000);
  }

  // Hanya beberapa kata terakhir yang tampil, seperti subtitle sungguhan
  const tail = text => text.trim().split(/\s+/).slice(-14).join(' ');

  // Sambungan ke server, hanya dibuat saat tombol Mulai pertama kali dipakai
  let socket = null;

  function denied() {
    stop(true);
    setStatus('Server menolak. Silakan login ulang.', true);
    window.dispatchEvent(new Event('subtitle-denied'));
  }

  function claim() {
    socket.emit('subtitle_start', { key: authKey() || '' }, reply => {
      if (wanted && !reply?.ok) denied();
    });
  }

  function connect() {
    if (socket) return claim();
    if (!window.io) return setStatus('Tidak bisa tersambung ke server. Muat ulang halaman.', true);
    socket = window.io();
    // Juga dipanggil setelah sambungan putus atau server restart
    socket.on('connect', () => {
      if (!wanted) return;
      claim();
      setStatus('🔴 Mendengarkan...');
    });
    socket.on('disconnect', () => { if (wanted) setStatus('Sambungan ke server terputus. Mencoba lagi...', true); });
    socket.on('subtitle_denied', denied);
    socket.on('subtitle_taken', () => {
      stop(true);
      setStatus('Dihentikan karena subtitle dimulai di tab lain.', true);
    });
  }

  // Saat putus, teks lama dibuang (tidak diantrekan) supaya tidak muncul terlambat di stream
  // done = kata yang baru saja final (dikirim sekali), live = tebakan yang masih bisa berubah
  const send = (done, live) => {
    if ((done.trim() || live.trim()) && socket?.connected) socket.emit('subtitle_text', { done, live });
  };

  // Terjemahan memakai penerjemah bawaan browser (Chrome 138+): gratis dan jalan di komputer ini
  let translator = null;
  let translatorPair = '';
  let translateQueue = Promise.resolve();
  const transNote = text => { $('subTransNote').textContent = text; };
  const sendTranslation = text => { if (socket?.connected) socket.emit('subtitle_translation', { text }); };

  // Harus dipanggil dari klik: browser hanya mau mengunduh model setelah ada tindakan pengguna
  async function prepareTranslator() {
    const source = $('subLang').value.slice(0, 2);
    const target = $('subTranslate').value;
    const pair = target && target !== source ? `${source}-${target}` : '';
    if (!pair) {
      translator = null;
      translatorPair = '';
      transNote('');
      return sendTranslation('');
    }
    if (pair === translatorPair) return;
    translatorPair = pair;
    translator = null;
    if (!('Translator' in window)) {
      translatorPair = '';
      return transNote('Browser ini belum punya penerjemah bawaan. Pakai Chrome 138 atau lebih baru.');
    }
    transNote('Menyiapkan penerjemah...');
    try {
      const created = await window.Translator.create({
        sourceLanguage: source,
        targetLanguage: target,
        monitor: monitor => monitor.addEventListener('downloadprogress', e => transNote(`Mengunduh model terjemahan... ${Math.round(e.loaded * 100)}%`))
      });
      if (pair !== translatorPair) return;
      translator = created;
      transNote('Terjemahan aktif.');
    } catch (e) {
      if (pair !== translatorPair) return;
      translatorPair = ''; // boleh dicoba lagi lewat klik berikutnya
      transNote('Penerjemah belum bisa disiapkan. Klik Mulai sekali lagi, atau pilih bahasa lain.');
    }
  }

  // Berurutan, supaya kalimat lama tidak menimpa kalimat yang lebih baru
  function translate(text) {
    const current = translator;
    if (!current || !text) return;
    translateQueue = translateQueue.then(async () => {
      const result = await current.translate(text);
      if (current !== translator) return;
      sendTranslation(result);
      $('subLog').textContent += '  → ' + result + '\n';
      $('subLog').scrollTop = $('subLog').scrollHeight;
    }).catch(() => transNote('Terjemahan gagal untuk satu kalimat.'));
  }

  async function loadUrl() {
    if (micPage || $('subUrl').value || !loggedIn()) return;
    const res = await fetch(api.base, { headers: api.headers() });
    if (res.ok) $('subUrl').value = `${location.origin}/subtitle-overlay?id=${(await res.json()).id}`;
  }

  // Pengukur suara: menunjukkan mikrofon yang dipakai dan apakah suara benar-benar masuk
  const QUIET = 0.05; // puncak sinyal di bawah ini dianggap tidak terdengar
  let meter = null;

  function micHint(text, ok) {
    if ($('subMicHint').textContent !== text) $('subMicHint').textContent = text;
    $('subMicHint').style.color = ok ? 'var(--ok-text)' : 'var(--warn-text)';
  }

  async function startMeter() {
    stopMeter();
    const current = meter = {};
    const media = navigator.mediaDevices;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!media?.getUserMedia || !Context) return;
    try {
      const stream = await media.getUserMedia({ audio: true });
      // Sudah dihentikan atau diganti selagi menunggu izin
      if (meter !== current) return stream.getTracks().forEach(t => t.stop());
      current.stream = stream;
      current.context = new Context();
      current.context.resume?.();
      const analyser = current.context.createAnalyser();
      current.context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      $('subMicName').textContent = stream.getAudioTracks()[0]?.label || '-';

      let windowStart = performance.now();
      let peak = 0;
      current.timer = setInterval(() => {
        // Tanpa klik (mulai otomatis) browser bisa menahan pengukur; jangan salah bilang mik senyap
        if (current.context.state === 'suspended') return micHint('Klik jendela ini untuk menyalakan indikator volume.', false);
        analyser.getFloatTimeDomainData(samples);
        const level = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
        $('subMicBar').style.width = Math.min(100, Math.round(level * 200)) + '%';
        peak = Math.max(peak, level);
        if (peak >= QUIET) micHint('Suara masuk.', true);
        if (performance.now() - windowStart < 4000) return;
        if (peak < QUIET) micHint('Suara hampir tidak terdengar. Periksa mikrofon yang dipilih dan volumenya.', false);
        windowStart = performance.now();
        peak = 0;
      }, 100);
    } catch (e) {
      if (meter === current) micHint('Mikrofon tidak bisa dibuka. Periksa izin mikrofon di browser.', false);
    }
  }

  function stopMeter() {
    if (!meter) return;
    clearInterval(meter.timer);
    meter.stream?.getTracks().forEach(t => t.stop());
    meter.context?.close();
    meter = null;
    $('subMicBar').style.width = '0%';
    $('subMicHint').textContent = '';
  }

  function start() {
    const Engine = engine();
    if (!Engine) return setStatus(NO_SUPPORT, true);
    recognition = new Engine();
    recognition.lang = $('subLang').value;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => setStatus('🔴 Mendengarkan...');
    recognition.onspeechstart = () => { speechStartedAt = performance.now(); };

    recognition.onresult = event => {
      if (!loggedIn()) return stop();
      if (speechStartedAt) {
        delays.push(performance.now() - speechStartedAt);
        speechStartedAt = 0;
        const average = delays.reduce((a, b) => a + b, 0) / delays.length / 1000;
        $('subStatDelay').textContent = average.toFixed(1) + 's';
      }
      if (document.hidden) $('subStatHidden').textContent = ++hiddenResults;

      let finalText = '', interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          finalText += text;
          words += text.trim().split(/\s+/).filter(Boolean).length;
          $('subStatWords').textContent = words;
          $('subLog').textContent += text.trim() + '\n';
          $('subLog').scrollTop = $('subLog').scrollHeight;
        } else {
          interimText += text;
        }
      }
      show(tail(finalText), tail(interimText));
      send(finalText, interimText);
      translate(finalText.trim());
    };

    recognition.onerror = event => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      setStatus(ERRORS[event.error] || 'Gagal: ' + event.error, true);
      if (event.error !== 'network') stop(true);
    };

    // Browser menghentikan sendiri setelah hening; sambungkan lagi selama tombol masih aktif
    recognition.onend = () => {
      if (!wanted) return;
      if (!loggedIn()) return stop();
      $('subStatRestart').textContent = ++restarts;
      setTimeout(() => { if (wanted) start(); }, 250);
    };

    recognition.start();
  }

  // Dipakai fitur lain di halaman yang sama (PNGTuber)
  const announce = running => window.dispatchEvent(new CustomEvent('subtitle-running', { detail: running }));

  function stop(keepStatus) {
    wanted = false;
    announce(false);
    if (recognition) recognition.abort();
    if (socket?.connected) socket.emit('subtitle_stop');
    stopMeter();
    $('subToggle').textContent = '🎙️ Mulai';
    $('subToggle').style.background = '';
    if (!keepStatus) setStatus('Berhenti');
  }

  if (!engine()) setStatus(NO_SUPPORT, true);

  $('subToggle').addEventListener('click', () => {
    if (wanted) return stop();
    if (!engine()) return setStatus(NO_SUPPORT, true);
    wanted = true;
    $('subToggle').textContent = '⏹️ Berhenti';
    $('subToggle').style.background = 'rgba(220, 38, 38, 0.25)';
    connect();
    loadUrl();
    prepareTranslator();
    startMeter();
    start();
    announce(true);
  });
  document.querySelector('.nav-item[data-tab="tabSubtitle"]')?.addEventListener('click', loadUrl);
  if (userPage) {
    document.getElementById('tabSubtitle').hidden = !loggedIn();
    document.getElementById('subGuest').hidden = loggedIn();
    loadUrl();
  }
  $('subUrlCopy').addEventListener('click', async () => {
    await loadUrl();
    if (!$('subUrl').value) return;
    await navigator.clipboard.writeText($('subUrl').value);
    setStatus('URL disalin');
  });
  document.addEventListener('click', () => meter?.context?.resume?.());
  $('subLang').value = localStorage.getItem('streampulse_subtitle_lang') || 'id-ID';
  $('subLang').addEventListener('change', () => {
    localStorage.setItem('streampulse_subtitle_lang', $('subLang').value);
    if (wanted) recognition.abort();
    prepareTranslator();
  });
  $('subTranslate').value = localStorage.getItem('streampulse_subtitle_translate') || '';
  $('subTranslate').addEventListener('change', () => {
    localStorage.setItem('streampulse_subtitle_translate', $('subTranslate').value);
    prepareTranslator();
  });
  $('subClear').addEventListener('click', () => {
    $('subLog').textContent = '';
    words = restarts = hiddenResults = 0;
    delays.length = 0;
    ['subStatWords', 'subStatRestart', 'subStatHidden'].forEach(id => { $(id).textContent = '0'; });
    $('subStatDelay').textContent = '-';
    show('', '');
  });
  $('subCopy').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('subLog').textContent);
    setStatus('Hasil disalin');
  });
})();
