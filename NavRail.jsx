import { motion } from 'motion/react';
import { Bell, MessageCircle, Newspaper, Users } from 'lucide-react';
import { navigate } from '../../lib/router.js';
import { useChats } from '../../store/chats.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Logo, spring } from '../../components/ui.jsx';

const ITEMS = [
  ['chats', 'Чаты', MessageCircle],
  ['feed', 'Лента', Newspaper],
  ['people', 'Люди', Users],
  ['activity', 'События', Bell],
];

export function NavRail({ section, param, me, events }) {
  const unread = useChats((s) => s.chats.reduce((n, c) => n + c.unread, 0));
  const badge = { chats: unread, activity: events };
  const onProfile = section === 'u' && param === me.username;

  return (
    <nav className="rail">
      <span className="rail__logo"><Logo size={34} /></span>
      {ITEMS.map(([id, label, Icon]) => (
        <button type="button" key={id} className={section === id ? 'is-on' : ''} aria-current={section === id ? 'page' : undefined} onClick={() => navigate(`/${id}`)}>
          {section === id && <motion.i layoutId="rail-pill" transition={spring} />}
          <motion.span whileTap={{ scale: 0.7, rotate: -15 }}><Icon size={24} /></motion.span>
          <small>{label}</small>
          {badge[id] > 0 && <motion.mark key={badge[id]} initial={{ scale: 1.8 }} animate={{ scale: 1 }}>{badge[id] > 99 ? '99+' : badge[id]}</motion.mark>}
        </button>
      ))}
      <button type="button" className={`rail__me ${onProfile ? 'is-on' : ''}`} onClick={() => navigate(`/u/${me.username}`)}>
        {onProfile && <motion.i layoutId="rail-pill" transition={spring} />}
        <span><Avatar user={me} size={32} /></span>
        <small>Я</small>
      </button>
    </nav>
  );
}
