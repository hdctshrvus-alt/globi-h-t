import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { shrinkImage } from '../../lib/media.js';
import { toastError } from '../../store/ui.js';
import { PACKS, Sticker } from '../stickers/packs.jsx';

const EMOJI = '😀 😁 😂 🤣 😊 😍 🥰 😘 😎 🤩 🥳 😏 😒 😞 😢 😭 😤 😡 🤯 😳 🥺 😱 🤔 🫡 🤫 😴 🤤 🤢 🤡 💀 👻 👽 🤖 💩 👍 👎 👏 🙌 🤝 🙏 💪 👀 🧠 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ✨ 🎉 🎂 🍕 🍔 🥟 ☕ 🍺 ⚽ 🎮 🎵 🚀 🌈 ☀️ 🌙 ❄️ 🐶 🐱 🦊 🐸'.split(' ');

function MyStickers({ onSend }) {
  const [items, setItems] = useState([]);
  const load = () => api.get('/stickers').then((r) => setItems(r.stickers)).catch(toastError);
  useEffect(() => {
    load();
  }, []);

  async function add(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { url } = await api.upload(await shrinkImage(file, 384), 'sticker.webp');
      await api.post('/stickers', { url });
      load();
    } catch (err) {
      toastError(err);
    }
  }

  return (
    <div className="panel__grid">
      <label className="panel__add">
        <Plus size={28} />
        <span>Из фото</span>
        <input type="file" accept="image/*" hidden onChange={add} />
      </label>
      {items.map((s) => (
        <span key={s.id} className="panel__mine">
          <button type="button" onClick={() => onSend({ url: s.url })}><img src={s.url} alt="Мой стикер" /></button>
          <button type="button" className="panel__remove" aria-label="Удалить стикер" onClick={() => api.del(`/stickers/${s.id}`).then(load)}><X size={12} /></button>
        </span>
      ))}
    </div>
  );
}

export function EmojiStickerPanel({ onEmoji, onSticker }) {
  const [tab, setTab] = useState('petya');
  const tabs = [...PACKS.map((p) => [p.id, p.title]), ['mine', 'Мои'], ['emoji', 'Эмодзи']];
  const pack = PACKS.find((p) => p.id === tab);

  return (
    <motion.div className="panel" initial={{ height: 0 }} animate={{ height: 290 }} exit={{ height: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 32 }}>
      <div className="tabs" role="tablist">
        {tabs.map(([id, title]) => (
          <button type="button" role="tab" aria-selected={tab === id} key={id} onClick={() => setTab(id)}>
            {title}
            {tab === id && <motion.i layoutId="panel-tab" />}
          </button>
        ))}
      </div>
      <div className="panel__body">
        {pack && (
          <div className="panel__grid">
            {pack.items.map((name, i) => (
              <motion.button type="button" key={`${tab}:${name}`} aria-label={name} onClick={() => onSticker({ sticker: `${tab}:${name}` })} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: i * 0.03, type: 'spring', stiffness: 400, damping: 18 }} whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.8 }}>
                <Sticker id={`${tab}:${name}`} />
              </motion.button>
            ))}
          </div>
        )}
        {tab === 'mine' && <MyStickers onSend={onSticker} />}
        {tab === 'emoji' && (
          <div className="panel__emoji">
            {EMOJI.map((e) => <button type="button" key={e} onClick={() => onEmoji(e)}>{e}</button>)}
          </div>
        )}
      </div>
    </motion.div>
  );
}
