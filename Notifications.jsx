import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../../lib/api.js';
import { navigate } from '../../lib/router.js';
import { ago } from '../../lib/format.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, Empty } from '../../components/ui.jsx';

const TEXT = { like: 'оценил(а) ваш пост', comment: 'прокомментировал(а) ваш пост', follow: 'подписался(ась) на вас' };

export function Notifications({ onRead }) {
  const [items, setItems] = useState(null);
  const canAsk = window.Notification?.permission === 'default';
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    api.get('/notifications')
      .then((r) => {
        setItems(r.notifications);
        return api.post('/notifications/read').then(onRead);
      })
      .catch(toastError);
  }, []);

  return (
    <div className="page">
      <div className="column">
        <header className="page__head">
          <h1>События</h1>
          {canAsk && !asked && <Button variant="soft" onClick={() => Notification.requestPermission().then(() => setAsked(true))}>Включить уведомления</Button>}
        </header>
        {items?.map((n, i) => (
          <motion.button type="button" key={n.id} className={`event ${n.read ? '' : 'is-new'}`} onClick={() => navigate(`/u/${n.actor.username}`)} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
            <Avatar user={n.actor} size={44} />
            <span>
              <span><b>{n.actor.name}</b> {TEXT[n.type]}</span>
              {n.preview && <small>«{n.preview}»</small>}
              <small>{ago(n.createdAt)}</small>
            </span>
          </motion.button>
        ))}
        {items?.length === 0 && <Empty title="Пока без событий"><p>Здесь появятся лайки, комментарии и новые подписчики.</p></Empty>}
      </div>
    </div>
  );
}
