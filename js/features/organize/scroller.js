// दाईं ओर खींचने वाला handle, तारीख के bubble के साथ
export function bindScroller() {
  const bar = document.getElementById('scroller'), bubble = document.getElementById('bubble');
  const range = () => document.documentElement.scrollHeight - innerHeight;
  const place = () => {
    bar.hidden = range() < innerHeight;
    bar.style.top = `${20 + (scrollY / Math.max(range(), 1)) * 55}vh`;
  };
  bar.onpointerdown = e => bar.setPointerCapture(e.pointerId);
  bar.onpointermove = e => {
    if (!bar.hasPointerCapture(e.pointerId)) return;
    const ratio = Math.min(1, Math.max(0, (e.clientY / innerHeight - 0.2) / 0.55));
    scrollTo(0, ratio * range());
    const seen = [...document.querySelectorAll('.entry')].find(n => n.getBoundingClientRect().bottom > innerHeight / 3);
    bubble.textContent = seen?.dataset.date || '';
    bubble.hidden = !seen;
  };
  bar.onlostpointercapture = () => { bubble.hidden = true; };
  addEventListener('scroll', place, { passive: true });
  new ResizeObserver(place).observe(document.body);
}
