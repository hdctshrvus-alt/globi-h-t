import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useUi } from '../store/ui.js';

export const spring = { type: 'spring', stiffness: 420, damping: 30 };

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <motion.button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} whileTap={{ scale: 0.85 }} {...props}>
      {children}
    </motion.button>
  );
}

export function Button({ children, variant = 'solid', className = '', ...props }) {
  return (
    <motion.button type="button" className={`btn btn--${variant} ${className}`} whileTap={{ scale: 0.95 }} {...props}>
      {children}
    </motion.button>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div
            className={`modal__box ${wide ? 'modal__box--wide' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 60, scale: 0.92, rotate: -1.5 }}
            animate={{ y: 0, scale: 1, rotate: 0 }}
            exit={{ y: 40, scale: 0.95 }}
            transition={spring}
          >
            <header className="modal__head">
              <h2>{title}</h2>
              <IconButton label="Закрыть" onClick={onClose}><X size={20} /></IconButton>
            </header>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div className="toasts" role="status">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} className="toast" layout initial={{ y: -30, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ x: 80, opacity: 0 }} transition={spring}>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Logo({ size = 28, live }) {
  return (
    <span className={`logo ${live ? 'logo--live' : ''}`} style={{ '--logo': `${size}px` }} aria-hidden="true">
      <i /><i /><i />
    </span>
  );
}

export function Empty({ title, children, art }) {
  return (
    <div className="empty">
      {art}
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Lightbox() {
  const src = useUi((s) => s.lightbox);
  return (
    <AnimatePresence>
      {src && (
        <motion.button className="lightbox" aria-label="Закрыть фото" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => useUi.setState({ lightbox: null })}>
          <motion.img src={src} alt="" initial={{ scale: 0.7 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }} transition={spring} />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
