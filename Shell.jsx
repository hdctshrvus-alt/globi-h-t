import { useCallback, useEffect, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { api } from '../../lib/api.js';
import { socket } from '../../lib/socket.js';
import { useRoute } from '../../lib/router.js';
import { useChats } from '../../store/chats.js';
import { useUi, toastError } from '../../store/ui.js';
import { Empty, Lightbox } from '../../components/ui.jsx';
import { NavRail } from './NavRail.jsx';
import { ChatList } from '../chats/ChatList.jsx';
import { ChatView } from '../chats/ChatView.jsx';
import { Effects } from '../chats/Effects.jsx';
import { CallOverlay } from '../calls/CallOverlay.jsx';
import { Feed } from '../feed/Feed.jsx';
import { People } from '../people/People.jsx';
import { Profile } from '../profile/Profile.jsx';
import { Notifications } from '../notifications/Notifications.jsx';
import { Sticker } from '../stickers/packs.jsx';

const EVENT_TEXT = { like: 'оценил(а) ваш пост', comment: 'оставил(а) комментарий', follow: 'подписался(ась) на вас' };

export function Shell({ me }) {
  const { section, param } = useRoute();
  const chatId = section === 'chats' ? Number(param) || null : null;
  const chat = useChats((s) => s.chats.find((c) => c.id === chatId));
  const shake = useUi((s) => s.shake);
  const controls = useAnimationControls();
  const [events, setEvents] = useState(0);
  const clearEvents = useCallback(() => setEvents(0), []);

  useEffect(() => {
    useChats.getState().load().catch(toastError);
    api.get('/notifications').then((r) => setEvents(r.notifications.filter((n) => !n.read).length)).catch(() => {});
    const onEvent = ({ type, actorName }) => {
      setEvents((n) => n + 1);
      useUi.getState().toast(`${actorName} ${EVENT_TEXT[type]}`);
    };
    socket.on('notification', onEvent);
    return () => socket.off('notification', onEvent);
  }, []);

  // «Встряска»: дрожит всё окно.
  useEffect(() => {
    if (shake) controls.start({ x: [0, -22, 20, -18, 15, -10, 7, 0], rotate: [0, -1, 1, -0.8, 0.6, 0, 0, 0], transition: { duration: 0.65 } });
  }, [shake, controls]);

  let page = null;
  if (section === 'chats') {
    page = (
      <div className={`messenger ${chat ? 'messenger--open' : ''}`}>
        <ChatList myId={me.id} activeId={chatId} />
        {chat ? (
          <ChatView chat={chat} myId={me.id} />
        ) : (
          <div className="messenger__idle">
            <Empty title="Выберите чат" art={<div className="empty__sticker empty__sticker--big"><Sticker id="petya:cool" /></div>}>
              <p>Или начните новый кнопкой с плюсом.</p>
            </Empty>
          </div>
        )}
      </div>
    );
  } else if (section === 'feed') page = <Feed me={me} />;
  else if (section === 'people') page = <People />;
  else if (section === 'activity') page = <Notifications onRead={clearEvents} />;
  else if (section === 'u') page = <Profile key={param} username={param} />;
  else page = <div className="page"><Empty title="Такой страницы нет" /></div>;

  return (
    <motion.div className={`app ${chat ? 'app--chat' : ''}`} animate={controls}>
      <NavRail section={section} param={param} me={me} events={events} />
      <main className="app__main">
        <motion.div key={section} className="app__page" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {page}
        </motion.div>
      </main>
      <CallOverlay />
      <Effects />
      <Lightbox />
    </motion.div>
  );
}
