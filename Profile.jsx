import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { LogOut, MessageCircle, Moon, Pencil, Sun, Volume2, VolumeX } from 'lucide-react';
import { api } from '../../lib/api.js';
import { presence, plural } from '../../lib/format.js';
import { useSession } from '../../store/session.js';
import { useChats } from '../../store/chats.js';
import { toastError, useUi } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, Empty, IconButton } from '../../components/ui.jsx';
import { Post } from '../feed/Post.jsx';
import { EditProfile } from './EditProfile.jsx';

export function Profile({ username }) {
  const me = useSession((s) => s.user);
  const { theme, sounds, toggleTheme, toggleSounds } = useUi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => {
    api.get(`/users/${encodeURIComponent(username)}`).then(setData).catch((e) => setError(e.message));
  }, [username]);

  useEffect(() => {
    setData(null);
    setError('');
    load();
  }, [load]);

  if (error) return <div className="page"><Empty title={error} /></div>;
  if (!data) return <div className="page" />;
  const { user, stats } = data;
  const own = user.id === me.id;

  async function follow() {
    try {
      const { following } = await api.post(`/users/${user.id}/follow`);
      setData((d) => ({ ...d, following, stats: { ...d.stats, followers: d.stats.followers + (following ? 1 : -1) } }));
    } catch (e) {
      toastError(e);
    }
  }

  return (
    <div className="page">
      <div className="column">
        <motion.div className="cover" style={{ background: user.color }} initial={{ scaleY: 0.4 }} animate={{ scaleY: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
          {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ '--i': i, '--h': 0.2 + Math.abs(Math.sin(i * 1.7 + user.id) * 0.8) }} />)}
        </motion.div>
        <div className="profile">
          <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
            <Avatar user={user} size={120} online={user.online && !own} />
          </motion.div>
          <div className="profile__actions">
            {own ? (
              <>
                <Button onClick={() => setEditing(true)}><Pencil size={16} /> Изменить</Button>
                <IconButton label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={21} /> : <Moon size={21} />}</IconButton>
                <IconButton label={sounds ? 'Выключить звуки' : 'Включить звуки'} onClick={toggleSounds}>{sounds ? <Volume2 size={21} /> : <VolumeX size={21} />}</IconButton>
                <IconButton label="Выйти из аккаунта" onClick={() => useSession.getState().logout()}><LogOut size={21} /></IconButton>
              </>
            ) : (
              <>
                <Button onClick={follow} variant={data.following ? 'soft' : 'solid'}>{data.following ? 'Вы подписаны' : 'Подписаться'}</Button>
                <Button variant="soft" onClick={() => useChats.getState().startDirect(user.id)}><MessageCircle size={17} /> Написать</Button>
              </>
            )}
          </div>
          <h1>{user.name} {user.status}</h1>
          <p className="muted">@{user.username}{!own && `, ${presence(user)}`}</p>
          {user.bio && <p>{user.bio}</p>}
          <dl>
            <div><dd>{stats.posts}</dd><dt>{plural(stats.posts, 'пост', 'поста', 'постов')}</dt></div>
            <div><dd>{stats.followers}</dd><dt>{plural(stats.followers, 'подписчик', 'подписчика', 'подписчиков')}</dt></div>
            <div><dd>{stats.following}</dd><dt>{plural(stats.following, 'подписка', 'подписки', 'подписок')}</dt></div>
          </dl>
        </div>
        {data.posts.map((p) => (
          <Post key={p.id} post={p} me={me} onDelete={load} />
        ))}
        {!data.posts.length && <Empty title="Постов пока нет">{own && <p>Напишите что-нибудь в ленте.</p>}</Empty>}
      </div>
      {own && editing && <EditProfile open onClose={() => setEditing(false)} onSaved={load} />}
    </div>
  );
}
