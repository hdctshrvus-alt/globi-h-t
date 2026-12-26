import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Search, Bookmark } from 'lucide-react';
import { navigate } from '../../lib/router.js';
import { listTime, preview } from '../../lib/format.js';
import { chatFace, useChats } from '../../store/chats.js';
import { Avatar } from '../../components/Avatar.jsx';
import { IconButton, spring } from '../../components/ui.jsx';
import { NewChat } from './NewChat.jsx';

export function ChatList({ myId, activeId }) {
  const chats = useChats((s) => s.chats);
  const loaded = useChats((s) => s.loaded);
  const typing = useChats((s) => s.typing);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const shown = chats.filter((c) => chatFace(c, myId).title.toLowerCase().includes(q.toLowerCase()));

  return (
    <aside className="list">
      <header className="list__head">
        <h1>Чаты</h1>
        <IconButton label="Избранное" onClick={() => useChats.getState().startDirect(myId)}><Bookmark size={21} /></IconButton>
        <IconButton label="Новый чат" className="icon-btn--accent" onClick={() => setCreating(true)}><Plus size={22} /></IconButton>
      </header>
      <label className="search">
        <Search size={17} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по чатам" aria-label="Поиск по чатам" />
      </label>
      <div className="list__items">
        <AnimatePresence initial={false}>
          {shown.map((c) => {
            const { title, peer } = chatFace(c, myId);
            const isTyping = Object.keys(typing[c.id] || {}).length > 0;
            return (
              <motion.button type="button" layout="position" key={c.id} transition={spring} className={`row ${activeId === c.id ? 'is-active' : ''}`} onClick={() => navigate(`/chats/${c.id}`)} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <Avatar user={peer} name={title} size={50} online={peer?.online && peer.id !== myId} />
                <span className="row__text">
                  <span><b>{title}</b><time>{c.lastMessage && listTime(c.lastMessage.createdAt)}</time></span>
                  <span>
                    {isTyping ? <em className="typing">печатает<span><i /><i /><i /></span></em> : <small>{preview(c.lastMessage)}</small>}
                    {c.unread > 0 && <motion.mark key={c.unread} initial={{ scale: 1.8 }} animate={{ scale: 1 }}>{c.unread}</motion.mark>}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </AnimatePresence>
        {loaded && !chats.length && (
          <div className="list__hint">
            <p>Здесь будут ваши разговоры.</p>
            <button type="button" onClick={() => setCreating(true)}>Найти собеседника</button>
          </div>
        )}
      </div>
      <NewChat open={creating} onClose={() => setCreating(false)} />
    </aside>
  );
}
