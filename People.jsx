import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { MessageCircle, Search, Share2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { navigate } from '../../lib/router.js';
import { useChats } from '../../store/chats.js';
import { toastError, useUi } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, IconButton, Empty } from '../../components/ui.jsx';

export function invite() {
  const url = location.origin;
  if (navigator.share) return navigator.share({ title: 'Гам', url }).catch(() => {});
  navigator.clipboard?.writeText(url).then(() => useUi.getState().toast('Ссылка скопирована'));
}

export function People() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => api.get(`/users?q=${encodeURIComponent(q)}`).then((r) => setUsers(r.users)).catch(toastError), 200);
    return () => clearTimeout(id);
  }, [q]);

  async function follow(u) {
    try {
      const { following } = await api.post(`/users/${u.id}/follow`);
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, following } : x)));
    } catch (e) {
      toastError(e);
    }
  }

  return (
    <div className="page">
      <div className="column">
        <header className="page__head">
          <h1>Люди</h1>
          <Button variant="soft" onClick={invite}><Share2 size={17} /> Позвать друзей</Button>
        </header>
        <label className="search">
          <Search size={17} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя или логин" aria-label="Поиск людей" />
        </label>
        <div className="people">
          {users?.map((u, i) => (
            <motion.div key={u.id} className="person" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
              <button type="button" onClick={() => navigate(`/u/${u.username}`)}>
                <Avatar user={u} size={52} online={u.online} />
                <span><b>{u.name} {u.status}</b><small>@{u.username}</small></span>
              </button>
              <IconButton label={`Написать: ${u.name}`} onClick={() => useChats.getState().startDirect(u.id)}><MessageCircle size={21} /></IconButton>
              <Button variant={u.following ? 'soft' : 'solid'} onClick={() => follow(u)}>{u.following ? 'Вы подписаны' : 'Подписаться'}</Button>
            </motion.div>
          ))}
        </div>
        {users?.length === 0 && (
          <Empty title={q ? 'Никого не нашли' : 'Вы здесь первый'}>
            <p>{q ? 'Проверьте имя или логин.' : 'Отправьте друзьям ссылку на сайт.'}</p>
          </Empty>
        )}
      </div>
    </div>
  );
}
