import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { api } from '../../lib/api.js';
import { shrinkImage } from '../../lib/media.js';
import { toastError, useUi } from '../../store/ui.js';
import { Button, Modal } from '../../components/ui.jsx';
import { THEMES } from '../chats/ChatInfo.jsx';

export function StoryCreator({ open, onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [text, setText] = useState('');
  const [bg, setBg] = useState('blue');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function publish() {
    setBusy(true);
    try {
      let media = null;
      if (file) media = (await api.upload(await shrinkImage(file), file.name)).url;
      await api.post('/stories', { media, text, bg });
      useUi.getState().toast('История опубликована');
      setFile(null);
      setText('');
      onClose();
      onDone();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Новая история">
      <div className="form">
        <div className={`story-preview theme-${bg}`}>
          {preview && (file.type.startsWith('video/') ? <video src={preview} autoPlay muted loop playsInline /> : <img src={preview} alt="" />)}
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder={file ? 'Подпись' : 'Что у вас?'} aria-label="Текст истории" className={file ? 'is-caption' : ''} />
        </div>
        <div className="themes">
          <div>
            {THEMES.map((t) => <button type="button" key={t} className={`swatch theme-${t} ${bg === t ? 'is-on' : ''}`} aria-label={`Фон ${t}`} onClick={() => setBg(t)} />)}
            <label className="icon-btn" title="Фото или видео">
              <ImagePlus size={22} />
              <input type="file" hidden accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => setFile(e.target.files[0] || null)} />
            </label>
          </div>
        </div>
        <Button onClick={publish} disabled={busy || (!file && !text.trim())}>{busy ? 'Публикуем…' : 'Опубликовать на сутки'}</Button>
      </div>
    </Modal>
  );
}
