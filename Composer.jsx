import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Camera, Check, FileUp, Image, Mic, Paperclip, PartyPopper, PenTool, SendHorizontal, Smile, Trash2, Vibrate, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { socket } from '../../lib/socket.js';
import { shrinkImage, useRecorder } from '../../lib/media.js';
import { preview, seconds } from '../../lib/format.js';
import { useChats } from '../../store/chats.js';
import { toastError, useUi } from '../../store/ui.js';
import { IconButton, spring } from '../../components/ui.jsx';
import { EmojiStickerPanel } from './EmojiStickerPanel.jsx';
import { CircleRecorder, CIRCLE_LIMIT } from './CircleRecorder.jsx';
import { DoodlePad } from './DoodlePad.jsx';
import { PollComposer } from './PollComposer.jsx';

const EFFECTS = [
  ['confetti', 'Хлопушка'],
  ['hearts', 'Сердечки'],
  ['slam', 'Бабах'],
];

export function Composer({ chat, reply, editing, onDone }) {
  const [text, setText] = useState('');
  const [panel, setPanel] = useState(false);
  const [attach, setAttach] = useState(false);
  const [effects, setEffects] = useState(false);
  const [modal, setModal] = useState(null);
  const [mode, setMode] = useState('audio'); // что пишет большая кнопка: голос или кружочек
  const [recording, setRecording] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const lastTyping = useRef(0);
  const voice = useRecorder('audio', 600);
  const circle = useRecorder('video', CIRCLE_LIMIT);
  const send = (payload) => useChats.getState().send(chat.id, { replyTo: reply?.id, ...payload }).then((ok) => (ok && onDone(), ok));

  useEffect(() => {
    setText(editing ? editing.text : '');
    if (editing || reply) input.current?.focus();
  }, [editing, reply]);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  // Пока идёт запись, собеседник это видит.
  useEffect(() => {
    if (!recording) return;
    const ping = () => socket.emit('typing', { chatId: chat.id, kind: recording === 'audio' ? 'voice' : 'circle' });
    ping();
    const id = setInterval(ping, 2000);
    return () => clearInterval(id);
  }, [recording, chat.id]);

  function change(value) {
    setText(value);
    if (Date.now() - lastTyping.current > 2000 && value) {
      lastTyping.current = Date.now();
      socket.emit('typing', { chatId: chat.id });
    }
  }

  async function submit(effect) {
    const body = text.trim();
    setEffects(false);
    if (!body) return;
    if (editing) {
      await api.patch(`/messages/${editing.id}`, { text: body }).then(onDone).catch(toastError);
      return;
    }
    setText('');
    if (!(await send({ type: 'text', text: body, effect }))) setText(body);
  }

  async function sendBlob(type, blob, name, data = {}) {
    setBusy(true);
    try {
      const { url, size } = await api.upload(blob, name);
      await send({ type, data: { url, size, ...data } });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  }

  async function sendFiles(files, asFile) {
    setAttach(false);
    for (const file of [...files].slice(0, 10)) {
      if (!asFile && file.type.startsWith('image/')) await sendBlob('image', await shrinkImage(file), file.name);
      else if (!asFile && /^video\/(mp4|webm|quicktime)$/.test(file.type)) await sendBlob('video', file, file.name);
      else await sendBlob('file', file, file.name, { name: file.name });
    }
  }

  async function startRecording() {
    const rec = mode === 'audio' ? voice : circle;
    try {
      if (!(await rec.start())) return;
      setRecording(mode);
      rec.onLimit(() => finish(mode));
    } catch (e) {
      useUi.getState().toast(e.name === 'NotAllowedError' ? 'Разрешите доступ к микрофону и камере в настройках браузера' : 'Не удалось начать запись');
    }
  }

  async function finish(kind = recording) {
    const rec = kind === 'audio' ? voice : circle;
    const result = await rec.stop();
    if (!result) return;
    setRecording(null);
    if (result.duration < 0.6) return useUi.getState().toast('Слишком короткая запись');
    const type = kind === 'audio' ? 'voice' : 'circle';
    await sendBlob(type, result.blob, `${type}.webm`, { duration: result.duration, peaks: result.peaks });
  }

  function cancel() {
    (recording === 'audio' ? voice : circle).cancel();
    setRecording(null);
  }

  const context = editing || reply;
  const showSend = !!text.trim() || !!editing;

  return (
    <footer className="composer">
      <AnimatePresence>
        {context && (
          <motion.div className="composer__context" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div>
              <b>{editing ? 'Изменяем сообщение' : 'Ответ'}</b>
              <span>{preview(context)}</span>
            </div>
            <IconButton label="Отменить" onClick={onDone}><X size={18} /></IconButton>
          </motion.div>
        )}
      </AnimatePresence>

      {recording === 'audio' ? (
        <motion.div className="composer__row" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
          <IconButton label="Удалить запись" onClick={cancel}><Trash2 size={22} /></IconButton>
          <div className="recbar">
            <i className="rec-dot" />
            <span>{seconds(voice.elapsed)}</span>
            <div className="recbar__wave">
              {voice.levels.map((v, i) => <i key={i} style={{ '--h': Math.max(0.1, v) }} />)}
            </div>
          </div>
          <IconButton label="Отправить голосовое" className="icon-btn--accent" onClick={() => finish()}><SendHorizontal size={22} /></IconButton>
        </motion.div>
      ) : (
        <div className="composer__row">
          {!editing && (
            <div className="composer__attach">
              <IconButton label="Прикрепить" onClick={() => setAttach((v) => !v)}>
                <motion.span animate={{ rotate: attach ? 135 : 0 }} transition={spring}>{attach ? <X size={22} /> : <Paperclip size={22} />}</motion.span>
              </IconButton>
              <AnimatePresence>
                {attach && (
                  <motion.div className="fan" initial="off" animate="on" exit="off" variants={{ on: { transition: { staggerChildren: 0.035, staggerDirection: -1 } }, off: {} }}>
                    {[
                      ['Фото и видео', Image, '#2f37f5', 'media'],
                      ['Файл', FileUp, '#7a3cf0', 'file'],
                      ['Нарисовать', PenTool, '#e0338a', 'doodle'],
                      ['Опрос', BarChart3, '#0fae87', 'poll'],
                      ['Встряхнуть', Vibrate, '#ff5a36', 'nudge'],
                    ].map(([label, Icon, color, key]) => {
                      const inner = (
                        <>
                          <span style={{ background: color }}><Icon size={18} /></span>
                          {label}
                        </>
                      );
                      const variants = { on: { x: 0, opacity: 1, scale: 1 }, off: { x: -30, opacity: 0, scale: 0.7 } };
                      return key === 'media' || key === 'file' ? (
                        <motion.label key={key} variants={variants}>
                          {inner}
                          <input type="file" hidden multiple accept={key === 'media' ? 'image/*,video/*' : undefined} onChange={(e) => sendFiles(e.target.files, key === 'file')} />
                        </motion.label>
                      ) : (
                        <motion.button type="button" key={key} variants={variants} onClick={() => { setAttach(false); key === 'nudge' ? send({ type: 'nudge' }) : setModal(key); }}>
                          {inner}
                        </motion.button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          <div className="composer__field">
            <textarea
              ref={input}
              rows={1}
              value={text}
              placeholder={busy ? 'Отправляем…' : 'Сообщение'}
              aria-label="Сообщение"
              maxLength={4000}
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) {
                  e.preventDefault();
                  submit();
                }
                if (e.key === 'Escape' && context) onDone();
              }}
              onPaste={(e) => e.clipboardData.files.length && (e.preventDefault(), sendFiles(e.clipboardData.files))}
            />
            <IconButton label="Стикеры и эмодзи" onClick={() => setPanel((v) => !v)} className={panel ? 'is-on' : ''}><Smile size={22} /></IconButton>
          </div>

          {showSend && !editing && (
            <div className="composer__effects">
              <IconButton label="Отправить с эффектом" onClick={() => setEffects((v) => !v)}><PartyPopper size={21} /></IconButton>
              <AnimatePresence>
                {effects && (
                  <motion.div className="menu menu--up" initial={{ scale: 0.6, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0 }}>
                    {EFFECTS.map(([id, label]) => <button type="button" key={id} onClick={() => submit(id)}>{label}</button>)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <AnimatePresence mode="popLayout" initial={false}>
            {showSend ? (
              <IconButton key="send" label={editing ? 'Сохранить' : 'Отправить'} className="icon-btn--accent" onClick={() => submit()} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}>
                {editing ? <Check size={22} /> : <SendHorizontal size={22} />}
              </IconButton>
            ) : (
              <span className="composer__rec" key="rec">
                <IconButton label={mode === 'audio' ? 'Переключить на кружочек' : 'Переключить на голос'} onClick={() => setMode((m) => (m === 'audio' ? 'video' : 'audio'))}>
                  {mode === 'audio' ? <Camera size={21} /> : <Mic size={21} />}
                </IconButton>
                <IconButton label={mode === 'audio' ? 'Записать голосовое' : 'Записать кружочек'} className="icon-btn--accent" onClick={startRecording} initial={{ scale: 0, rotate: 90 }} animate={{ scale: 1, rotate: 0 }}>
                  <motion.span key={mode} initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={spring}>
                    {mode === 'audio' ? <Mic size={22} /> : <Camera size={22} />}
                  </motion.span>
                </IconButton>
              </span>
            )}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {panel && <EmojiStickerPanel onEmoji={(e) => change(text + e)} onSticker={(data) => send({ type: 'sticker', data })} />}
        {recording === 'video' && <CircleRecorder recorder={circle} onCancel={cancel} onSend={() => finish()} />}
      </AnimatePresence>
      <DoodlePad open={modal === 'doodle'} onClose={() => setModal(null)} onSend={(blob) => { setModal(null); sendBlob('doodle', blob, 'doodle.png'); }} />
      <PollComposer open={modal === 'poll'} onClose={() => setModal(null)} onSend={send} />
    </footer>
  );
}
