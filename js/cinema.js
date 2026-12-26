'use strict';
(() => {
  const cover = document.getElementById('cover');
  const poster = document.getElementById('poster');
  try {
    poster.classList.toggle('lake', localStorage.getItem('vvip.cover') === 'lake');
  } catch { /* 封面切换在隐私模式下仍然可用 */ }
  cover.onclick = () => {
    const lake = poster.classList.toggle('lake');
    try { localStorage.setItem('vvip.cover', lake ? 'lake' : 'coast'); } catch {}
  };
})();
