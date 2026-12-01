(() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('me')) localStorage.setItem('me', '1');
    if (q.has('notme')) localStorage.removeItem('me');
    if (localStorage.getItem('me')) return; // owner's own phone is not counted
  } catch (e) {}

  const rid = () => Math.random().toString(36).slice(2, 12);
  let vid;
  try { vid = localStorage.getItem('vid'); if (!vid) { vid = rid(); localStorage.setItem('vid', vid); } } catch (e) { vid = rid(); }
  const pid = rid();

  const send = (ev, extra) => {
    const body = JSON.stringify(Object.assign({ pid, vid, ev }, extra || {}));
    try {
      if (navigator.sendBeacon && navigator.sendBeacon('/t', new Blob([body], { type: 'text/plain' }))) return;
    } catch (e) {}
    fetch('/t', { method: 'POST', body, keepalive: true }).catch(() => {});
  };

  send('open');

  const secs = ['cakeband', 'era', 'result', 'certband', 'cd', 'final'];
  let max = 0;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = secs.findIndex(c => e.target.classList.contains(c)) + 1;
    if (i > max) { max = i; send('step', { step: i }); }
  }), { rootMargin: '-45% 0px -45% 0px' });
  secs.forEach(c => { const el = document.querySelector('.' + c); if (el) io.observe(el); });

  const w = document.getElementById('wish');
  let cake = false;
  if (w) new MutationObserver(() => { if (!cake && w.textContent) { cake = true; send('cake'); } })
    .observe(w, { childList: true, characterData: true, subtree: true });

  let t = 0;
  setInterval(() => { if (document.visibilityState === 'visible') { t += 15; send('ping', { t }); } }, 15000);
})();
