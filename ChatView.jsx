import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, Info, Phone, Video } from 'lucide-react';
import { navigate } from '../../lib/router.js';
import { presence, plural } from '../../lib/format.js';
import { chatFace, useChats } from '../../store/chats.js';
import { useCall } from '../../store/call.js';
import { Avatar } from '../../components/Avatar.jsx';
import { IconButton } from '../../components/ui.jsx';
import { MessageList } from './MessageList.jsx';
import { Composer } from './Composer.jsx';
import { ChatInfo } from './ChatInfo.jsx';

const TYPING = { text: 'печатает', voice: 'записывает голосовое', circle: 'записывает кружочек' };

function Status({ chat, myId, peer }) {
  const typing = useChats((s) => s.typing[chat.id]);
  const [userId, kind] = Object.entries(typing || {})[0] || [];
  if (kind) {
    const name = chat.type === 'group' ? `${chat.members.find((m) => m.id === Number(userId))?.name} ` : '';
    return (
      <small className="typing">
        {name}{TYPING[kind]}<span><i /><i /><i /></span>
      </small>
    );
  }
  if (chat.type === 'group') {
    const n = chat.members.length;
    const online = chat.members.filter((m) => m.online).length;
    return <small>{n} {plural(n, 'участник', 'участника', 'участников')}, {online} в сети</small>;
  }
  return <small>{peer.id === myId ? 'Заметки и файлы для себя' : presence(peer)}</small>;
}

export function ChatView({ chat, myId }) {
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [info, setInfo] = useState(false);
  const { title, peer } = chatFace(chat, myId);
  const call = (video) => useCall.getState().start(chat.id, title, video);
  const done = () => {
    setReply(null);
    setEditing(null);
  };

  useEffect(() => {
    useChats.getState().open(chat.id);
    done();
    return () => useChats.getState().open(null);
  }, [chat.id]);

  return (
    <motion.section className={`chat theme-${chat.theme}`} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
      <header className="chat__head">
        <IconButton label="К списку чатов" className="only-mobile" onClick={() => navigate('/chats')}><ChevronLeft size={24} /></IconButton>
        <button type="button" className="chat__who" onClick={() => (peer ? navigate(`/u/${peer.username}`) : setInfo(true))}>
          <Avatar user={peer} name={title} size={42} online={peer?.online && peer.id !== myId} />
          <span>
            <b>{title}</b>
            <Status chat={chat} myId={myId} peer={peer} />
          </span>
        </button>
        {peer?.id !== myId && (
          <>
            <IconButton label="Позвонить" onClick={() => call(false)}><Phone size={21} /></IconButton>
            <IconButton label="Видеозвонок" onClick={() => call(true)}><Video size={23} /></IconButton>
          </>
        )}
        <IconButton label="О чате" onClick={() => setInfo(true)}><Info size={21} /></IconButton>
      </header>
      <MessageList key={chat.id} chat={chat} myId={myId} onReply={(m) => { setEditing(null); setReply(m); }} onEdit={(m) => { setReply(null); setEditing(m); }} />
      <Composer key={`c${chat.id}`} chat={chat} reply={reply} editing={editing} onDone={done} />
      <AnimatePresence>
        <ChatInfo chat={chat} open={info} onClose={() => setInfo(false)} />
      </AnimatePresence>
    </motion.section>
  );
}
