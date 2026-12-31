// Anchored floating popover dropdown menu (VM Stream-style, smart viewport flip)
let active = null;

function cleanupListeners() {
  document.removeEventListener('pointerdown', onOutside, true);
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('scroll', onScroll, true);
  window.removeEventListener('resize', closePopover);
}

function onOutside(e) {
  if (!active) return;
  if (active.node.contains(e.target)) return;
  // Allow native color input picker interactions without flickering closed
  if (e.target.closest?.('.custom-color-picker')) return;
  closePopover();
}

function onKey(e) {
  if (e.key === 'Escape' && active) {
    e.stopPropagation();
    closePopover();
  }
}

function onScroll(e) {
  if (!active) return;
  if (active.node.contains(e.target)) return;
  closePopover();
}

export function isPopoverOpen() {
  return Boolean(active);
}

export function closePopover() {
  if (!active) return;
  const { node } = active;
  active = null;
  cleanupListeners();
  node.classList.remove('is-open');
  setTimeout(() => node.remove(), 160);
}

export function openPopover(anchorEl, ...children) {
  closePopover();
  const node = document.createElement('div');
  node.className = 'vm-popover';
  node.setAttribute('role', 'menu');
  node.append(...children.filter(Boolean));
  document.body.append(node);

  // Measure & position anchored to trigger button with smart vertical flip
  const vw = window.innerWidth || 360;
  const vh = window.innerHeight || 720;
  const pad = 12;
  const rect = anchorEl?.getBoundingClientRect?.() || {
    top: vh * 0.25,
    bottom: vh * 0.25,
    right: vw - pad,
    left: vw - pad - 36
  };
  const menuW = node.offsetWidth || 224;
  const menuH = node.offsetHeight || 280;

  let left = rect.right - menuW;
  left = Math.max(pad, Math.min(vw - menuW - pad, left));

  const spaceBelow = vh - rect.bottom - pad;
  const spaceAbove = rect.top - pad;
  let top;
  let flipUp = false;
  if (spaceBelow >= menuH || spaceBelow >= spaceAbove) {
    top = Math.min(vh - menuH - pad, rect.bottom + 6);
  } else {
    top = Math.max(pad, rect.top - menuH - 6);
    flipUp = true;
  }

  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
  node.style.transformOrigin = flipUp ? 'right bottom' : 'right top';

  active = { node, anchorEl };
  requestAnimationFrame(() => node.classList.add('is-open'));

  // Defer listener registration slightly so the opening tap doesn't dismiss immediately
  setTimeout(() => {
    if (active?.node !== node) return;
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', closePopover);
  }, 0);
}
