// screen lock (encryption नहीं)
import { el } from '../../core/dom.js';
import { vmButton, vmInput } from '../../core/ui/components.js';
import { shut } from '../../core/ui/sheet.js';
import { t, prefs } from '../../i18n/index.js';

async function hash(pin, salt) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const hasPin = () => Boolean(prefs.get('pin', ''));
export async function setPin(pin) {
  const salt = crypto.randomUUID();
  prefs.set('pin', `${salt}:${await hash(pin, salt)}`);
}
export const clearPin = () => prefs.set('pin', '');
export async function checkPin(pin) {
  const [salt, saved] = prefs.get('pin', '').split(':');
  return saved === await hash(pin, salt);
}
export function showLock() {
  if (!hasPin() || document.getElementById('lock')) return;
  shut();
  const input = vmInput({ type: 'password', inputMode: 'numeric', 'aria-label': 'PIN', placeholder: 'PIN' });
  const note = el('p', { role: 'status', className: 'vm-muted' });
  const open = async () => {
    if (!await checkPin(input.value)) { note.textContent = t('wrongPin'); input.value = ''; return; }
    document.getElementById('lock').remove();
    document.body.classList.remove('locked');
  };
  input.onkeydown = e => { if (e.key === 'Enter') open(); };
  document.body.classList.add('locked');
  document.body.append(el('div', { id: 'lock' },
    el('h1', { textContent: 'VM Timeline Notes' }),
    el('h2', { textContent: t('enterPin') }),
    input,
    vmButton(t('openApp'), '', '', { variant: 'primary', onclick: open }),
    note,
    vmButton(t('forgot'), 'eraseRecovery', '', { variant: 'ghost' })
  ));
  input.focus();
}
