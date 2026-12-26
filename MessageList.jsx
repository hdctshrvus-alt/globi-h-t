import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown } from 'lucide-react';
import { dayLabel } from '../../lib/format.js';
import { useChats } from '../../store/chats.js';
import { Empty } from '../../components/ui.jsx';
import { Sticker } from '../stickers/packs.jsx';
import { Message } from './Message.jsx';

const SYSTEM = { created: 'создал(а) группу', joined: 'теперь в группе', left: 'вышел(а) из группы' };

export function MessageList({ chat, myId, onReply, onEdit }) {
  const list = useChats((s) => s.messages[chat.id]);
  const scroller = useRef(null);
  const stick = useRef(true);
  const prev = useRef({ first: 0, height: 0 });
  const [opened] = useState(() => Date.now());
  const [away, setAway] = useState(false);

  const toBottom = (behavior = 'auto') => scroller.current.scrollTo({ top: scroller.current.scrollHeight, behavior });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!list?.length) return;
    const last = list.at(-1);
    // Подгрузили старые сообщения: держим взгляд на том же месте.
    if (prev.current.first && list[0].id < prev.current.first) el.scrollTop += el.scrollHeight - prev.current.height;
    else if (stick.current || last.userId === myId) toBottom();
    prev.current = { first: list[0].id, height: el.scrollHeight };
  }, [list, myId]);

  function onScroll() {
    const el = scroller.current;
    const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick.current = gap < 80;
    setAway(gap > 400);
    if (el.scrollTop < 120) {
      prev.current.height = el.scrollHeight;
      useChats.getState().older(chat.id);
    }
  }

  const people = Object.fromEntries(chat.members.map((m) => [m.id, m]));
  const readUpTo = Math.max(0, ...chat.members.filter((m) => m.id !== myId).map((m) => m.lastReadId));

  return (
    <div className="stream">
      <div className="stream__scroll" ref={scroller} onScroll={onScroll} onLoadCapture={() => stick.current && toBottom()}>
        {list && !list.length && (
          <Empty title="Тут пока тихо" art={<div className="empty__sticker"><Sticker id="petya:hi" /></div>}>
            <p>Напишите первое сообщение или пришлите стикер.</p>
          </Empty>
        )}
        {list?.map((m, i) => {
          const before = list[i - 1];
          const newDay = !before || new Date(before.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          return (
            <Fragment key={m.id}>
              {newDay && <div className="stream__day">{dayLabel(m.createdAt)}</div>}
              {m.type === 'system' ? (
                <div className="stream__system">{people[m.userId]?.name || 'Участник'} {SYSTEM[m.data.event]}</div>
              ) : (
                <Message
                  message={m}
                  mine={m.userId === myId}
                  myId={myId}
                  author={people[m.userId]}
                  showAuthor={chat.type === 'group' && (newDay || before.userId !== m.userId || before.type === 'system')}
                  read={readUpTo >= m.id}
                  fresh={m.createdAt > opened - 1000}
                  onReply={onReply}
                  onEdit={onEdit}
                />
              )}
            </Fragment>
          );
        })}
      </div>
      <AnimatePresence>
        {away && (
          <motion.button type="button" className="stream__down" aria-label="Вниз" onClick={() => toBottom('smooth')} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <ArrowDown size={20} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
