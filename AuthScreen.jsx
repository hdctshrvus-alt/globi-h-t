import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSession } from '../../store/session.js';
import { Button, Logo } from '../../components/ui.jsx';
import { Sticker } from '../stickers/packs.jsx';

const drop = (delay, rotate) => ({
  initial: { y: -500, rotate: rotate * 4, opacity: 0 },
  animate: { y: 0, rotate, opacity: 1 },
  transition: { delay, type: 'spring', stiffness: 140, damping: 13 },
});

export function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await useSession.getState().enter(mode, form);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth__stage" aria-hidden="true">
        <h1 className="wordmark">
          {[...'гам'].map((c, i) => (
            <motion.span key={i} initial={{ y: 80, scaleY: 0.3 }} animate={{ y: 0, scaleY: 1 }} transition={{ delay: 0.1 + i * 0.09, type: 'spring', stiffness: 300, damping: 9 }} whileHover={{ y: -18, rotate: i % 2 ? 8 : -8 }}>
              {c}
            </motion.span>
          ))}
        </h1>
        <p>Пишите, звоните и галдите со своими.</p>
        {/* Маленькая живая переписка: то, ради чего сюда приходят. Стикеры можно таскать. */}
        <div className="auth__demo">
          <motion.div className="demo-bubble" {...drop(0.5, -4)} drag dragSnapToOrigin>ты где? мы уже все тут</motion.div>
          <motion.div className="demo-bubble demo-bubble--voice" {...drop(0.8, 3)} drag dragSnapToOrigin>
            {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--i': i, '--h': 0.25 + Math.abs(Math.sin(i * 0.9)) * 0.75 }} />)}
            <span>0:07</span>
          </motion.div>
          <motion.div className="demo-sticker demo-sticker--a" {...drop(1.1, -9)} drag dragSnapToOrigin whileTap={{ scale: 1.25 }}><Sticker id="petya:love" /></motion.div>
          <motion.div className="demo-sticker demo-sticker--b" {...drop(1.35, 10)} drag dragSnapToOrigin whileTap={{ scale: 1.25 }}><Sticker id="words:call" /></motion.div>
        </div>
      </section>

      <motion.section className="auth__panel" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
        <Logo size={44} live={busy} />
        <h2>{mode === 'login' ? 'С возвращением' : 'Новый аккаунт'}</h2>
        <form className="form" onSubmit={submit}>
          <AnimatePresence initial={false}>
            {mode === 'register' && (
              <motion.label initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                Имя<input {...field('name')} required maxLength={40} autoComplete="name" placeholder="Саша" />
              </motion.label>
            )}
          </AnimatePresence>
          <label>Логин<input {...field('username')} required minLength={3} maxLength={24} autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="sasha_21" /></label>
          <label>Пароль<input {...field('password')} type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'Минимум 8 символов' : ''} /></label>
          {error && <motion.p className="form__error" role="alert" key={error} initial={{ x: -12 }} animate={{ x: [-12, 10, -6, 4, 0] }}>{error}</motion.p>}
          <Button type="submit" disabled={busy}>{mode === 'login' ? 'Войти' : 'Зарегистрироваться'}</Button>
        </form>
        <button type="button" className="auth__switch" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
          {mode === 'login' ? 'Нет аккаунта? Создать' : 'Уже есть аккаунт? Войти'}
        </button>
      </motion.section>
    </main>
  );
}
