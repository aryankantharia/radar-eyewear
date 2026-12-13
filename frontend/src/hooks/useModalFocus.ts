import { useEffect, useRef } from 'react';
export function useModalFocus(onClose: () => void, open = true) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if(!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const nodes = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]') ?? []).filter(e => e.getClientRects().length);
    nodes()[0]?.focus();
    const handle = (e: KeyboardEvent) => {
      if(e.key === 'Escape') {e.preventDefault(); closeRef.current();}
      if(e.key !== 'Tab') return;
      const targets = nodes(), first = targets[0], last = targets[targets.length - 1];
      if(!first) {e.preventDefault(); ref.current?.focus(); return;}
      if(e.shiftKey && document.activeElement === first) {e.preventDefault(); last?.focus();}
      else if(!e.shiftKey && document.activeElement === last) {e.preventDefault(); first.focus();}
    };
    document.addEventListener('keydown', handle);
    return () => {document.removeEventListener('keydown',handle); document.body.style.overflow = overflow; previous?.focus();};
  }, [open]);
  return ref;
}
