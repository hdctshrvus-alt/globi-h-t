import { useState } from 'react';
import { api } from '../../lib/api.js';
import { navigate } from '../../lib/router.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, Modal } from '../../components/ui.jsx';
import { presence } from '../../lib/format.js';
import { UserPicker, toggle } from './NewChat.jsx';

export const THEMES = ['blue', 'coral', 'mint', 'lemon', 'grape', 'night'];

export function ChatInfo({ chat, open, onClose }) {
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState([]);
  const group = chat.type === 'group';
  const patch = (body) => api.patch(`/chats/${chat.id}`, body).catch(toastError);

  async function add() {
    await api.post(`/chats/${chat.id}/members`, { userIds: picked }).catch(toastError);
    setPicked([]);
    setAdding(false);
  }

  return (
    <Modal open={open} onClose={onClose} title={group ? chat.title : 'Настройки чата'}>
      <div className="form">
        <div className="themes">
          <span>Цвет чата, его видят все участники</span>
          <div>
            {THEMES.map((t) => (
              <button type="button" key={t} className={`swatch theme-${t} ${chat.theme === t ? 'is-on' : ''}`} aria-label={`Цвет ${t}`} onClick={() => patch({ theme: t })} />
            ))}
          </div>
        </div>
        <ul className="picker">
          {chat.members.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { onClose(); navigate(`/u/${m.username}`); }}>
                <Avatar user={m} size={38} online={m.online} />
                <span><b>{m.name}</b><small>{presence(m)}</small></span>
              </button>
            </li>
          ))}
        </ul>
        {group && adding && (
          <>
            <UserPicker picked={picked} exclude={chat.members.map((m) => m.id)} onToggle={(id) => setPicked((p) => toggle(p, id))} />
            <Button onClick={add} disabled={!picked.length}>Добавить в группу</Button>
          </>
        )}
        {group && !adding && <Button variant="soft" onClick={() => setAdding(true)}>Добавить людей</Button>}
        {group && (
          <Button variant="danger" onClick={() => api.del(`/chats/${chat.id}/members/me`).then(() => { onClose(); navigate('/chats'); }).catch(toastError)}>
            Выйти из группы
          </Button>
        )}
      </div>
    </Modal>
  );
}
