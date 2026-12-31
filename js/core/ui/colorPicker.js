// Modern 2D Square Saturation/Value Color Picker with Hue & Tone Sliders (0 dependencies)
import { el } from '../dom.js';
import { openSheet, shut } from './sheet.js';
import { t } from '../../i18n/index.js';

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255)
  ];
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hexToHsv(hex) {
  const clean = (hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { h: 214, s: 0.7, v: 0.95 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function openColorPicker(initialHex, { onApply, onReset } = {}) {
  let { h, s, v } = hexToHsv(initialHex);

  const canvas = el('canvas', { className: 'vm-cp-square', width: 280, height: 196 });
  const ctx = canvas.getContext('2d');
  const thumb = el('span', { className: 'vm-cp-thumb', 'aria-hidden': 'true' });
  const squareWrap = el('div', { className: 'vm-cp-wrap' }, canvas, thumb);

  const hueInput = el('input', {
    type: 'range', min: '0', max: '359', step: '1',
    value: String(Math.round(h)),
    className: 'vm-cp-slider vm-cp-hue',
    'aria-label': t('cpHue')
  });

  const toneInput = el('input', {
    type: 'range', min: '10', max: '100', step: '1',
    value: String(Math.round(v * 100)),
    className: 'vm-cp-slider vm-cp-tone',
    'aria-label': t('cpTone')
  });

  const swatch = el('span', { className: 'vm-cp-swatch', 'aria-hidden': 'true' });
  const hexLabel = el('span', { className: 'vm-cp-hex' });
  const preview = el('div', { className: 'vm-cp-preview' }, swatch, hexLabel);

  const drawSquare = () => {
    const w = canvas.width;
    const ch = canvas.height;
    const [hr, hg, hb] = hsvToRgb(h, 1, 1);
    ctx.fillStyle = `rgb(${hr}, ${hg}, ${hb})`;
    ctx.fillRect(0, 0, w, ch);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, ch);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, ch);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, ch);
  };

  const syncUi = () => {
    const hex = rgbToHex(...hsvToRgb(h, s, v));
    const [hr, hg, hb] = hsvToRgb(h, s, 1);
    swatch.style.background = hex;
    hexLabel.textContent = hex;
    thumb.style.left = `${(s * 100).toFixed(2)}%`;
    thumb.style.top = `${((1 - v) * 100).toFixed(2)}%`;
    thumb.style.background = hex;
    hueInput.value = String(Math.round(h));
    toneInput.value = String(Math.round(v * 100));
    toneInput.style.setProperty('--vm-cp-base', `rgb(${hr}, ${hg}, ${hb})`);
  };

  const pickFromPointer = e => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    v = Math.max(0.1, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    syncUi();
  };

  let dragging = false;
  squareWrap.addEventListener('pointerdown', e => {
    dragging = true;
    squareWrap.setPointerCapture?.(e.pointerId);
    pickFromPointer(e);
  });
  squareWrap.addEventListener('pointermove', e => {
    if (dragging) pickFromPointer(e);
  });
  for (const evt of ['pointerup', 'pointercancel']) {
    squareWrap.addEventListener(evt, () => { dragging = false; });
  }

  hueInput.oninput = () => {
    h = Number(hueInput.value);
    drawSquare();
    syncUi();
  };
  toneInput.oninput = () => {
    v = Number(toneInput.value) / 100;
    syncUi();
  };

  const resetBtn = el('button', { type: 'button', className: 'vm-btn vm-btn-ghost', textContent: t('colorDefault') });
  resetBtn.onclick = () => { shut(); onReset?.(); };

  const cancelBtn = el('button', { type: 'button', className: 'vm-btn vm-btn-secondary', textContent: t('close') });
  cancelBtn.onclick = () => shut();

  const applyBtn = el('button', { type: 'button', className: 'vm-btn vm-btn-primary', textContent: t('cpApply') });
  applyBtn.onclick = () => {
    const hex = rgbToHex(...hsvToRgb(h, s, v));
    shut();
    onApply?.(hex);
  };

  const actionsRow = el('div', { className: 'vm-cp-actions' }, resetBtn, el('div', { className: 'vm-cp-right' }, cancelBtn, applyBtn));

  drawSquare();
  syncUi();

  openSheet(t('color'),
    el('div', { className: 'vm-cp-box' },
      squareWrap,
      el('label', { className: 'vm-cp-label' }, el('span', { textContent: t('cpHue') }), hueInput),
      el('label', { className: 'vm-cp-label' }, el('span', { textContent: t('cpTone') }), toneInput),
      preview,
      actionsRow
    )
  );
}
