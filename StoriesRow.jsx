import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { api } from '../../lib/api.js';
import { socket } from '../../lib/socket.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { StoryViewer } from './StoryViewer.jsx';
import { StoryCreator } from './StoryCreator.jsx';

export function StoriesRow({ me }) {
  const [groups, setGroups] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(() => api.get('/stories').then((r) => setGroups(r.groups)).catch(toastError), []);

  useEffect(() => {
    load();
    socket.on('story:new', load);
    return () => socket.off('story:new', load);
  }, [load]);

  const unseen = (g) => g.items.some((i) => !i.seen);
  const mine = groups.find((g) => g.user.id === me.id);
  const others = groups.filter((g) => g.user.id !== me.id).sort((a, b) => unseen(b) - unseen(a));
  const order = mine ? [mine, ...others] : others;

  return (
    <div className="stories">
      <motion.button type="button" className="story-chip" whileTap={{ scale: 0.9 }} onClick={() => setCreating(true)}>
        <span className="story-chip__add"><Plus size={26} /></span>
        <small>Новая</small>
      </motion.button>
      {order.map((g, i) => (
        <motion.button type="button" key={g.user.id} className="story-chip" onClick={() => setViewing(i)} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: i * 0.05 }} whileTap={{ scale: 0.9 }}>
          <span className={`story-ring ${unseen(g) && g.user.id !== me.id ? 'is-new' : ''}`}>
            <Avatar user={g.user} size={56} />
          </span>
          <small>{g.user.id === me.id ? 'Моя' : g.user.name}</small>
        </motion.button>
      ))}
      {viewing !== null && order[viewing] && <StoryViewer groups={order} start={viewing} me={me} onClose={() => { setViewing(null); load(); }} />}
      <StoryCreator open={creating} onClose={() => setCreating(false)} onDone={load} />
    </div>
  );
}
