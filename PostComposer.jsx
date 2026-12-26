import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ImagePlus, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { shrinkImage } from '../../lib/media.js';
import { toastError } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Button } from '../../components/ui.jsx';

export function PostComposer({ me, onPosted }) {
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);

  async function addImages(e) {
    const files = [...e.target.files].slice(0, 4 - images.length);
    e.target.value = '';
    setBusy(true);
    try {
      for (const file of files) {
        const { url } = await api.upload(await shrinkImage(file), file.name);
        setImages((list) => [...list, url]);
      }
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    try {
      const { post } = await api.post('/posts', { text, images });
      setText('');
      setImages([]);
      onPosted(post);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="write">
      <Avatar user={me} size={46} />
      <div className="write__body">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Что нового?" aria-label="Текст поста" rows={2} maxLength={3000} />
        <div className="write__images">
          <AnimatePresence>
            {images.map((url) => (
              <motion.span key={url} initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}>
                <img src={url} alt="" />
                <button type="button" aria-label="Убрать фото" onClick={() => setImages((l) => l.filter((u) => u !== url))}><X size={13} /></button>
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <div className="write__bar">
          <label className="icon-btn" title="Добавить фото">
            <ImagePlus size={22} />
            <input type="file" hidden multiple accept="image/*" onChange={addImages} />
          </label>
          <Button onClick={publish} disabled={busy || (!text.trim() && !images.length)}>{busy ? 'Секунду…' : 'Опубликовать'}</Button>
        </div>
      </div>
    </div>
  );
}
