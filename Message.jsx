import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCheck, Copy, FileDown, Pencil, Phone, PhoneMissed, Reply, SmilePlus, Trash2, Video, Vibrate } from 'lucide-react';
import { api } from '../../lib/api.js';
import { clock, fileSize, preview, seconds } from '../../lib/format.js';
import { toastError, useUi } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { spring } from '../../components/ui.jsx';
import { Sticker } from '../stickers/packs.jsx';
import { VoiceMessage } from './VoiceMessage.jsx';
import { CircleMessage } from './CircleMessage.jsx';
import { PollMessage } from './PollMessage.jsx';

const REACTIONS = ['❤️', '🔥', '😂', '😮', '😢', '👍', '🎉'];
const BARE = ['sticker', 'circle']; // без пузыря

const react = (id, emoji) => api.post(`/messages/${id}/react`, { emoji }).catch(toastError);

/** Ссылки становятся кликабельными, остальное остаётся обычным текстом. */
function RichText({ text }) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer noopener">{part}</a> : part,
  );
}

function Content({ message, myId }) {
  const { type, data, text } = message;
  const zoom = () => useUi.setState({ lightbox: data.url });
  if (message.deleted) return <em className="muted">Сообщение удалено</em>;
  switch (type) {
    case 'voice': return <VoiceMessage data={data} />;
    case 'circle': return <CircleMessage data={data} />;
    case 'poll': return <PollMessage message={message} myId={myId} />;
    case 'sticker':
      return (
        <motion.div className="bubble-sticker" whileTap={{ scale: 1.2, rotate: -8 }}>
          {data.url ? <img src={data.url} alt="Стикер" /> : <Sticker id={data.sticker} />}
        </motion.div>
      );
    case 'image':
    case 'doodle':
      return (
        <button type="button" className={`bubble-image ${type === 'doodle' ? 'bubble-image--doodle' : ''}`} onClick={zoom}>
          <img src={data.url} alt={type === 'doodle' ? 'Рисунок' : 'Фото'} loading="lazy" />
        </button>
      );
    case 'video': return <video className="bubble-video" src={`${data.url}#t=0.1`} controls playsInline preload="metadata" />;
    case 'file':
      return (
        <a className="bubble-file" href={data.url} download={data.name}>
          <FileDown size={26} />
          <span><b>{data.name}</b><small>{fileSize(data.size)}</small></span>
        </a>
      );
    case 'nudge':
      return <span className="bubble-nudge"><Vibrate size={20} /> Встряска!</span>;
    case 'call': {
      const Icon = data.missed ? PhoneMissed : data.video ? Video : Phone;
      return (
        <span className={`bubble-call ${data.missed ? 'is-missed' : ''}`}>
          <Icon size={20} />
          <span><b>{data.missed ? 'Пропущенный звонок' : data.video ? 'Видеозвонок' : 'Звонок'}</b>{!data.missed && <small>{seconds(data.duration)}</small>}</span>
        </span>
      );
    }
    default:
      return <span className="bubble-text"><RichText text={text} /></span>;
  }
}

function Actions({ message, mine, onReply, onEdit, close }) {
  const run = (fn) => () => {
    fn();
    close();
  };
  return (
    <motion.div className={`actions ${mine ? 'actions--mine' : ''}`} initial={{ opacity: 0, scale: 0.6, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring}>
      <div className="actions__reactions">
        {REACTIONS.map((e, i) => (
          <motion.button type="button" key={e} onClick={run(() => react(message.id, e))} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: i * 0.025 }} whileHover={{ scale: 1.35, y: -4 }}>
            {e}
          </motion.button>
        ))}
      </div>
      <div className="actions__list">
        <button type="button" onClick={run(() => onReply(message))}><Reply size={16} /> Ответить</button>
        {message.type === 'text' && <button type="button" onClick={run(() => navigator.clipboard?.writeText(message.text))}><Copy size={16} /> Копировать</button>}
        {mine && message.type === 'text' && <button type="button" onClick={run(() => onEdit(message))}><Pencil size={16} /> Изменить</button>}
        {mine && <button type="button" className="danger" onClick={run(() => api.del(`/messages/${message.id}`).catch(toastError))}><Trash2 size={16} /> Удалить</button>}
      </div>
    </motion.div>
  );
}

export const Message = memo(function Message({ message, mine, myId, author, showAuthor, read, fresh, onReply, onEdit }) {
  const [menu, setMenu] = useState(false);
  const box = useRef(null);
  const bare = BARE.includes(message.type) && !message.deleted;

  useEffect(() => {
    if (!menu) return;
    const outside = (e) => !box.current.contains(e.target) && setMenu(false);
    const esc = (e) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  const grouped = {};
  for (const r of message.reactions || []) (grouped[r.emoji] ||= []).push(r.userId);

  const slam = fresh && message.effect === 'slam';

  return (
    <motion.div
      ref={box}
      className={`msg ${mine ? 'msg--mine' : ''} ${menu ? 'msg--menu' : ''}`}
      initial={fresh ? (slam ? { scale: 3.2, opacity: 0, rotate: -8 } : { y: 24, scale: 0.7, opacity: 0 }) : false}
      animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
      transition={slam ? { type: 'spring', stiffness: 600, damping: 22 } : spring}
      style={{ transformOrigin: mine ? '100% 100%' : '0% 100%' }}
    >
      {!mine && <span className="msg__avatar">{showAuthor && <Avatar user={author} size={30} />}</span>}
      <motion.div
        className="msg__column"
        drag={message.deleted ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: mine ? 0.4 : 0, right: mine ? 0 : 0.4 }}
        onDragEnd={(_, info) => Math.abs(info.offset.x) > 70 && onReply(message)}
      >
        {showAuthor && !mine && author && <span className="msg__author" style={{ color: author.color }}>{author.name}</span>}
        <div
          className={`bubble ${bare ? 'bubble--bare' : ''} bubble--${message.type}`}
          onContextMenu={(e) => {
            if (message.deleted) return;
            e.preventDefault();
            setMenu(true);
          }}
          onMouseDown={(e) => e.detail > 1 && e.preventDefault()}
          onDoubleClick={(e) => !message.deleted && !e.target.closest('button, a, video') && react(message.id, '❤️')}
        >
          {message.reply && (
            <span className="bubble__quote">{message.reply.deleted ? 'Сообщение удалено' : preview(message.reply)}</span>
          )}
          <Content message={message} myId={myId} />
          <span className="bubble__meta">
            {message.editedAt && 'изменено '}
            {clock(message.createdAt)}
            {mine && !message.deleted && (read ? <CheckCheck size={15} aria-label="прочитано" /> : <Check size={15} aria-label="отправлено" />)}
          </span>
        </div>
        {Object.keys(grouped).length > 0 && (
          <div className="reactions">
            <AnimatePresence>
              {Object.entries(grouped).map(([emoji, ids]) => (
                <motion.button type="button" key={emoji} className={ids.includes(myId) ? 'is-mine' : ''} onClick={() => react(message.id, emoji)} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                  {emoji}{ids.length > 1 && <b>{ids.length}</b>}
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>
      {!message.deleted && (
        <button type="button" className="msg__more" aria-label="Действия с сообщением" onClick={() => setMenu((v) => !v)}>
          <SmilePlus size={17} />
        </button>
      )}
      <AnimatePresence>
        {menu && <Actions message={message} mine={mine} onReply={onReply} onEdit={onEdit} close={() => setMenu(false)} />}
      </AnimatePresence>
    </motion.div>
  );
});
