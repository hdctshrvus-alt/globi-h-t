import { useState } from 'react';
import { Camera } from 'lucide-react';
import { api } from '../../lib/api.js';
import { shrinkImage } from '../../lib/media.js';
import { useSession } from '../../store/session.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button, Modal } from '../../components/ui.jsx';

const COLORS = ['#2f37f5', '#ff5a36', '#0fae87', '#e0338a', '#7a3cf0', '#d98a00', '#1b1464'];
const STATUSES = ['', '🔥', '😴', '🎧', '💻', '📚', '🏃', '🌴', '🤒', '💔'];

export function EditProfile({ open, onClose, onSaved }) {
  const user = useSession((s) => s.user);
  const [form, setForm] = useState(user);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function pickAvatar(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      set({ avatar: (await api.upload(await shrinkImage(file, 512), 'avatar.webp')).url });
    } catch (err) {
      toastError(err);
    }
  }

  async function save(e) {
    e.preventDefault();
    try {
      const { name, bio, status, color, avatar } = form;
      await useSession.getState().update({ name, bio, status, color, avatar });
      onSaved();
      onClose();
    } catch (err) {
      toastError(err);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Мой профиль">
      <form className="form" onSubmit={save}>
        <label className="avatar-pick">
          <Avatar user={form} size={92} />
          <span><Camera size={16} /> Сменить фото</span>
          <input type="file" accept="image/*" hidden onChange={pickAvatar} />
        </label>
        {form.avatar && <Button variant="soft" onClick={() => set({ avatar: null })}>Убрать фото</Button>}
        <label>Имя<input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} required /></label>
        <label>О себе<textarea value={form.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={200} rows={3} /></label>
        <div className="chips">
          <span>Настроение</span>
          {STATUSES.map((s) => (
            <button type="button" key={s} className={form.status === s ? 'is-on' : ''} onClick={() => set({ status: s })}>{s || 'нет'}</button>
          ))}
        </div>
        <div className="themes">
          <span>Мой цвет</span>
          <div>
            {COLORS.map((c) => <button type="button" key={c} className={`swatch ${form.color === c ? 'is-on' : ''}`} style={{ background: c }} aria-label="Цвет" onClick={() => set({ color: c })} />)}
          </div>
        </div>
        <Button type="submit">Сохранить</Button>
      </form>
    </Modal>
  );
}
