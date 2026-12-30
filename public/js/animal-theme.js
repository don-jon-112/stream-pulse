// Tema Animal: hewan dipilih tetap berdasarkan nama, dipakai semua overlay
window.AnimalTheme = (function () {
  const animals = ['cat', 'dog', 'bunny', 'panda'];
  function pick(name) {
    let hash = 0;
    for (const ch of String(name || '').toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return animals[hash % animals.length];
  }
  return { pick, src: name => `/images/animals/${pick(name)}.svg` };
})();
