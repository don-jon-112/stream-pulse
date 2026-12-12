/* Tes subtitle (Tahap 0) di panel admin: suara mikrofon -> teks, tanpa dikirim ke server kita. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('tabSubtitle')) return;

  const NO_SUPPORT = 'Browser ini tidak mendukung pengenalan suara. Buka di Chrome atau Edge.';
  const ERRORS = {
    'not-allowed': 'Izin mikrofon ditolak. Izinkan mikrofon untuk halaman ini lalu klik Mulai lagi.',
    'service-not-allowed': 'Browser menolak layanan pengenal suara. Coba Chrome atau Edge.',
    'audio-capture': 'Mikrofon tidak ditemukan.',
    'network': 'Tidak bisa menghubungi layanan pengenal suara. Cek internet.',
    'language-not-supported': 'Bahasa ini tidak didukung browser Anda.'
  };

  const engine = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const loggedIn = () => !!sessionStorage.getItem('streampulse_admin_token');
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

  function stop(keepStatus) {
    wanted = false;
    if (recognition) recognition.abort();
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
    start();
  });
  $('subLang').addEventListener('change', () => { if (wanted) recognition.abort(); });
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
