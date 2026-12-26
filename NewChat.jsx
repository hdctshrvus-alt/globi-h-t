import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { api } from '../../lib/api.js';
import { navigate } from '../../lib/router.js';
import { useChats } from '../../store/chats.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, Modal } from '../../components/ui.jsx';

export function UserPicker({ picked, onToggle, exclude = [] }) {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState([]);
  useEffect(() => {
    const id = setTimeout(() => api.get(`/users?q=${encodeURIComponent(q)}`).then((r) => setUsers(r.users)).catch(toastError), 200);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя или логин" aria-label="Поиск людей" />
      <ul className="picker">
        {users.filter((u) => !exclude.includes(u.id)).map((u) => (
          <li key={u.id}>
            <button type="button" onClick={() => onToggle(u.id)} aria-pressed={picked.includes(u.id)}>
              <Avatar user={u} size={38} online={u.online} />
              <span><b>{u.name}</b><small>@{u.username}</small></span>
              {picked.includes(u.id) && <motion.i initial={{ scale: 0 }} animate={{ scale: 1 }}><Check size={14} /></motion.i>}
            </button>
          </li>
        ))}
        {!users.length && <li className="muted">Никого не нашли. Позовите друзей зарегистрироваться по вашей ссылке.</li>}
      </ul>
    </>
  );
}

export const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function NewChat({ open, onClose }) {
  const [picked, setPicked] = useState([]);
  const [title, setTitle] = useState('');
  const close = () => {
    setPicked([]);
    setTitle('');
    onClose();
  };

  async function create() {
    if (picked.length === 1) await useChats.getState().startDirect(picked[0]);
    else {
      try {
        const { chat } = await api.post('/chats', { type: 'group', title, memberIds: picked });
        await useChats.getState().load();
        navigate(`/chats/${chat.id}`);
      } catch (e) {
        return toastError(e);
      }
    }
    close();
  }

  return (
    <Modal open={open} onClose={close} title="Новый чат">
      <div className="form">
        <UserPicker picked={picked} onToggle={(id) => setPicked((p) => toggle(p, id))} />
        {picked.length > 1 && <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название группы" aria-label="Название группы" maxLength={60} />}
        <Button disabled={!picked.length || (picked.length > 1 && !title.trim())} onClick={create}>
          {picked.length > 1 ? 'Создать группу' : 'Открыть чат'}
        </Button>
      </div>
    </Modal>
  );
}
