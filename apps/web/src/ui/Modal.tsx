import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export function Modal({ title, onClose, children, closeDisabled=false }: { title: string; onClose: () => void; children: ReactNode; closeDisabled?:boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-modal-autofocus]')?.focus();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className="arcade-modal" aria-label={title} onCancel={event=>{event.preventDefault();if(!closeDisabled) onClose();}}>
    <div className="modal-heading"><h2>{title}</h2><button className="secondary" disabled={closeDisabled} onClick={onClose} aria-label={`Fechar ${title}`}>Fechar</button></div>
    {children}
  </dialog>;
}
