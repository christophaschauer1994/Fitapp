import { useEffect, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Icon } from './Icon';

export const route = signal(location.hash.slice(1) || '/');
window.addEventListener('hashchange', () => { route.value = location.hash.slice(1) || '/'; window.scrollTo(0, 0); });
export const navigate = (path, replace) => {
  if (replace) location.replace('#' + path); else location.hash = path;
};

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function Header({ title, back, right, sub }) {
  return (
    <header class="hdr">
      <div class="hdr-row">
        {back && <button class="icon-btn" onClick={() => (typeof back === 'string' ? navigate(back) : history.back())} aria-label="Zurück"><Icon name="left" /></button>}
        <div class="hdr-title"><h1>{title}</h1>{sub && <div class="muted small">{sub}</div>}</div>
        <div class="hdr-right">{right}</div>
      </div>
    </header>
  );
}

export function Sheet({ open, onClose, title, children, footer, full }) {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('noscroll');
    return () => document.body.classList.remove('noscroll');
  }, [open]);
  if (!open) return null;
  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div class={`sheet ${full ? 'full' : ''}`}>
        <div class="sheet-hdr">
          <h2>{title}</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Schließen"><Icon name="x" /></button>
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-footer">{footer}</div>}
      </div>
    </div>
  );
}

// Aktionsmenü: actions = [{label, onClick, danger}]
export const actionSheet = signal(null);
export function ActionSheetHost() {
  const a = actionSheet.value;
  if (!a) return null;
  const close = () => (actionSheet.value = null);
  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="action-sheet">
        {a.title && <div class="as-title">{a.title}</div>}
        {a.actions.map((x) => (
          <button class={`as-btn ${x.danger ? 'danger' : ''}`} onClick={() => { close(); x.onClick(); }}>{x.label}</button>
        ))}
        <button class="as-btn cancel" onClick={close}>Abbrechen</button>
      </div>
    </div>
  );
}

export const toast = signal(null);
let toastT;
export const showToast = (msg) => { toast.value = msg; clearTimeout(toastT); toastT = setTimeout(() => (toast.value = null), 2200); };
export function ToastHost() { return toast.value ? <div class="toast">{toast.value}</div> : null; }

export function Seg({ options, value, onChange }) {
  return (
    <div class="seg">
      {options.map(([v, l]) => <button class={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function Stat({ value, unit, label, big }) {
  return (
    <div class={`stat ${big ? 'big' : ''}`}>
      <div class="stat-v">{value}{unit && <small>{unit}</small>}</div>
      <div class="stat-l">{label}</div>
    </div>
  );
}
