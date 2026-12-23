// The story below the ride. A small engine comes down its own rail as the page is read, and each stop wakes as she reaches it, with a puff of steam.
// Without this file the six stops stand as they are: every word and picture is in the page.
const root = document.querySelector('.chaps');
if (root) {
  const chaps = [...root.querySelectorAll('.chap')], eng = root.querySelector('.rail-t'), puff = document.createElement('i');
  puff.className = 'puff'; root.querySelector('.rail').appendChild(puff);
  let near = false, tick = false, woke = -1;
  const read = () => { tick = false; const r = root.getBoundingClientRect(), at = innerHeight * .64, y = Math.max(0, Math.min(r.height, at - r.top));
    eng.style.transform = 'translateY(' + y.toFixed(1) + 'px) rotate(90deg)'; let n = 0; for (const c of chaps) { const on = c.getBoundingClientRect().top - r.top <= y + 1; c.classList.toggle('on', on); if (on) n++; }
    if (woke >= 0 && n > woke) { puff.style.top = y.toFixed(1) + 'px'; puff.classList.remove('go'); void puff.offsetWidth; puff.classList.add('go'); } woke = n; };
  const ask = () => { if (near && !tick) { tick = true; requestAnimationFrame(read); } };
  // it listens to the scroll only while the story is on the screen, so the ride above pays nothing for it
  new IntersectionObserver(es => { near = es[0].isIntersecting; ask(); }, { rootMargin: '200px 0px' }).observe(root);
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  document.documentElement.classList.add('story-on'); read();
}
