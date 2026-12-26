import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Eye, SendHorizontal, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { ago } from '../../lib/format.js';
import { useChats } from '../../store/chats.js';
import { toastError, useUi } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { IconButton } from '../../components/ui.jsx';

const DURATION = 6000;
const isVideo = (url) => /\.(mp4|webm|mov)$/.test(url || '');

export function StoryViewer({ groups, start, me, onClose }) {
  const [at, setAt] = useState(() => {
    const first = groups[start].items.findIndex((i) => !i.seen);
    return { group: start, item: Math.max(0, first) };
  });
  const [paused, setPaused] = useState(false);
  const [answer, setAnswer] = useState('');
  const bar = useRef(null);
  const elapsed = useRef(0);
  const pressed = useRef(0);
  const group = groups[at.group];
  const story = group.items[at.item];
  const own = group.user.id === me.id;

  const step = useCallback(
    (dir) => {
      const item = at.item + dir;
      if (item >= 0 && item < groups[at.group].items.length) return setAt({ group: at.group, item });
      const next = at.group + dir;
      if (next < 0) return setAt({ group: 0, item: 0 });
      if (next >= groups.length) return onClose();
      setAt({ group: next, item: dir > 0 ? 0 : groups[next].items.length - 1 });
    },
    [at, groups, onClose],
  );

  useEffect(() => {
    elapsed.current = 0;
    api.post(`/stories/${story.id}/view`).catch(() => {});
  }, [story.id]);

  useEffect(() => {
    if (paused) return;
    let frame;
    let last = performance.now();
    const tick = (now) => {
      elapsed.current += now - last;
      last = now;
      bar.current?.style.setProperty('--p', Math.min(1, elapsed.current / DURATION));
      if (elapsed.current >= DURATION) return step(1);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, step]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, onClose]);

  async function reply(e) {
    e.preventDefault();
    if (!answer.trim()) return;
    try {
      const { chat } = await api.post('/chats', { type: 'direct', userId: group.user.id });
      await useChats.getState().send(chat.id, { type: 'text', text: `Ответ на историю: ${answer.trim()}` });
      useUi.getState().toast('Ответ отправлен');
      setAnswer('');
      setPaused(false);
    } catch (err) {
      toastError(err);
    }
  }

  const press = () => {
    pressed.current = Date.now();
    setPaused(true);
  };
  const release = (dir) => () => {
    setPaused(false);
    if (Date.now() - pressed.current < 250) step(dir);
  };

  return createPortal(
    <motion.div className="viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div key={at.group} className={`viewer__card theme-${story.bg}`} initial={{ rotateY: 70, scale: 0.9 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 26 }}>
        {story.media && (isVideo(story.media) ? <video key={story.id} src={story.media} autoPlay playsInline loop /> : <img src={story.media} alt="" />)}
        {story.text && <p className={story.media ? 'is-caption' : ''}>{story.text}</p>}
        <button type="button" className="viewer__zone viewer__zone--prev" aria-label="Назад" onPointerDown={press} onPointerUp={release(-1)} onPointerCancel={() => setPaused(false)} />
        <button type="button" className="viewer__zone viewer__zone--next" aria-label="Дальше" onPointerDown={press} onPointerUp={release(1)} onPointerCancel={() => setPaused(false)} />
        <header>
          <div className="viewer__bars">
            {group.items.map((item, i) => (
              <i key={item.id} ref={i === at.item ? bar : null} style={{ '--p': i < at.item ? 1 : 0 }} />
            ))}
          </div>
          <Avatar user={group.user} size={36} />
          <span><b>{group.user.name}</b><small>{ago(story.createdAt)}</small></span>
          {own && (
            <IconButton label="Удалить историю" onClick={() => api.del(`/stories/${story.id}`).then(onClose).catch(toastError)}><Trash2 size={19} /></IconButton>
          )}
          <IconButton label="Закрыть" onClick={onClose}><X size={22} /></IconButton>
        </header>
        <footer>
          {own ? (
            <span className="viewer__views"><Eye size={18} /> {story.views}</span>
          ) : (
            <form onSubmit={reply}>
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} placeholder="Ответить" aria-label="Ответить на историю" />
              <IconButton label="Отправить" type="submit" onPointerDown={(e) => e.preventDefault()}><SendHorizontal size={20} /></IconButton>
            </form>
          )}
        </footer>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
