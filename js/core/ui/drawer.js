// Left-sliding Navigation Drawer (shared UI primitive, 0 dependencies)
const getDrawer = () => document.getElementById('vmDrawer');
const getBackdrop = () => document.getElementById('vmDrawerBackdrop');

let bound = false;

function bindGestures() {
  if (bound) return;
  bound = true;
  const backdrop = getBackdrop();
  const drawer = getDrawer();
  if (backdrop) backdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isDrawerOpen()) closeDrawer();
  });

  if (drawer) {
    let startX = 0;
    let deltaX = 0;
    let tracking = false;
    drawer.addEventListener('touchstart', e => {
      if (!isDrawerOpen()) return;
      startX = e.touches[0].clientX;
      deltaX = 0;
      tracking = true;
    }, { passive: true });
    drawer.addEventListener('touchmove', e => {
      if (!tracking) return;
      deltaX = Math.min(0, e.touches[0].clientX - startX);
      if (deltaX < -6) {
        drawer.style.transition = 'none';
        drawer.style.transform = `translateX(${deltaX}px)`;
      }
    }, { passive: true });
    drawer.addEventListener('touchend', () => {
      if (!tracking) return;
      tracking = false;
      drawer.style.transition = '';
      drawer.style.transform = '';
      if (deltaX < -72) closeDrawer();
    });
  }
}

export function isDrawerOpen() {
  return Boolean(getDrawer()?.classList.contains('is-open'));
}

export function openDrawer(header, ...sections) {
  bindGestures();
  const drawer = getDrawer();
  const backdrop = getBackdrop();
  if (!drawer || !backdrop) return;
  drawer.replaceChildren(header, ...sections.filter(Boolean));
  drawer.hidden = false;
  backdrop.hidden = false;
  // Trigger transition on next frame
  requestAnimationFrame(() => {
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
  });
  document.body.classList.add('drawer-open');
}

export function closeDrawer() {
  const drawer = getDrawer();
  const backdrop = getBackdrop();
  if (!drawer || !backdrop) return;
  drawer.classList.remove('is-open');
  backdrop.classList.remove('is-open');
  document.body.classList.remove('drawer-open');
  setTimeout(() => {
    if (!drawer.classList.contains('is-open')) {
      drawer.hidden = true;
      backdrop.hidden = true;
    }
  }, 240);
}
