import { createContext, useContext, useLayoutEffect, useRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

const ModalDismiss = createContext<() => void>(() => {});

function isBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { top, right, bottom, left } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

export function Modal({ labelledBy, className, onClose, dismissible = true, children }: {
  labelledBy: string;
  className: string;
  onClose: () => void;
  dismissible?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPressed = useRef(false);
  const closeHandler = useRef(onClose);

  useLayoutEffect(() => { closeHandler.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  async function dismiss() {
    const element = dialog.current;
    if (!dismissible || !element?.open || element.dataset.closing) return;
    element.dataset.closing = 'true';
    element.querySelector<HTMLElement>(':scope > .store-modal-scroll')?.setAttribute('inert', '');
    const animations = element.getAnimations().filter(animation =>
      'animationName' in animation && animation.animationName === 'store-modal-out');
    await Promise.allSettled(animations.map(animation => animation.finished));
    if (!element.open) return;
    element.close();
    closeHandler.current();
  }

  return <dialog ref={dialog} aria-labelledby={labelledBy} className={`store-modal ${className}`}
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      dismiss();
    }}
    onPointerDown={event => { backdropPressed.current = event.isPrimary && event.button === 0 && isBackdrop(event); }}
    onPointerCancel={() => { backdropPressed.current = false; }}
    onClick={event => {
      const clickedBackdrop = backdropPressed.current && isBackdrop(event);
      backdropPressed.current = false;
      if (clickedBackdrop) dismiss();
    }}>
    <ModalDismiss.Provider value={dismiss}>
      <div className="store-modal-scroll">{children}</div>
    </ModalDismiss.Provider>
  </dialog>;
}

export function ModalDismissButton(props: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'>) {
  const dismiss = useContext(ModalDismiss);
  return <button {...props} type="button" onClick={dismiss} />;
}

export function ModalCloseButton({ label = 'Cerrar diálogo', disabled, className = '' }: {
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  return <ModalDismissButton aria-label={label} disabled={disabled}
    className={`icon-button modal-close-button ${className}`}>
    <X size={21} aria-hidden="true" />
  </ModalDismissButton>;
}

