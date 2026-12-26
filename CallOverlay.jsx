import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Mic, MicOff, Minimize2, MonitorUp, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useLevel } from '../../lib/media.js';
import { seconds } from '../../lib/format.js';
import { useCall } from '../../store/call.js';
import { useChats } from '../../store/chats.js';
import { useSession } from '../../store/session.js';
import { Avatar } from '../../components/Avatar.jsx';
import { IconButton, spring } from '../../components/ui.jsx';

function Tile({ stream, user, name, showVideo, self, muted, sharing, waiting }) {
  const video = useRef(null);
  const level = useLevel(stream); // круг вокруг аватара дышит в такт голосу
  useEffect(() => {
    if (video.current && video.current.srcObject !== stream) video.current.srcObject = stream || null;
  }, [stream, showVideo]);

  return (
    <motion.div layout className="tile" ref={level} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={spring}>
      {/* Видео не убираем из DOM: через него же играет звук собеседника. */}
      <video ref={video} autoPlay playsInline muted={self} className={`${showVideo ? '' : 'is-hidden'} ${self && !sharing ? 'is-mirror' : ''}`} />
      {!showVideo && (
        <div className="tile__voice">
          <span className="blob blob--a" /><span className="blob blob--b" />
          <Avatar user={user} name={name} size={112} />
        </div>
      )}
      <span className="tile__name">
        {muted && <MicOff size={14} />}
        {self ? 'Вы' : name}
        {waiting && ', соединяемся…'}
      </span>
    </motion.div>
  );
}

function Timer({ since }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return seconds((Date.now() - since) / 1000);
}

export function CallOverlay() {
  const call = useCall();
  const me = useSession((s) => s.user);
  const members = useChats((s) => s.chats.find((c) => c.id === call.chatId)?.members) || [];
  const peers = Object.entries(call.peers);
  const userOf = (id) => members.find((m) => m.id === id);

  if (call.status === 'idle') return null;

  if (call.status === 'incoming') {
    return (
      <motion.div className="incoming" initial={{ y: -200 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} role="alertdialog" aria-label="Входящий звонок">
        <span className="incoming__who">
          <motion.span animate={{ rotate: [0, -12, 12, -12, 12, 0] }} transition={{ repeat: Infinity, duration: 0.9, repeatDelay: 0.6 }}>
            <Avatar user={call.from} size={58} />
          </motion.span>
          <span><b>{call.title}</b><small>{call.video ? 'Видеозвонок' : 'Звонит вам'}</small></span>
        </span>
        <IconButton label="Отклонить" className="icon-btn--big icon-btn--danger" onClick={call.decline}><PhoneOff size={24} /></IconButton>
        <IconButton label="Ответить" className="icon-btn--big icon-btn--ok" onClick={() => call.accept(false)}><Phone size={24} /></IconButton>
        {call.video && <IconButton label="Ответить с видео" className="icon-btn--big icon-btn--ok" onClick={() => call.accept(true)}><Video size={24} /></IconButton>}
      </motion.div>
    );
  }

  return (
    <motion.div className={`call ${call.minimized ? 'call--mini' : ''}`} initial={{ clipPath: 'circle(0% at 90% 8%)' }} animate={{ clipPath: 'circle(150% at 90% 8%)' }} transition={{ duration: 0.55, ease: [0.3, 0.8, 0.3, 1] }}>
      <header className="call__head">
        <span>
          <b>{call.title}</b>
          <small>{call.startedAt ? <Timer since={call.startedAt} /> : peers.length ? 'Соединяемся…' : 'Вызываем…'}</small>
        </span>
        <IconButton label={call.minimized ? 'Развернуть' : 'Свернуть'} onClick={() => call.setMinimized(!call.minimized)}>
          <Minimize2 size={20} />
        </IconButton>
      </header>
      <div className={`call__grid call__grid--${Math.min(peers.length + 1, 6)}`} onClick={() => call.minimized && call.setMinimized(false)}>
        <AnimatePresence>
          {peers.map(([id, p]) => (
            <Tile key={id} stream={p.stream} user={userOf(p.userId)} name={userOf(p.userId)?.name || 'Участник'} muted={p.muted} showVideo={!!p.stream && !p.camOff} waiting={p.state !== 'connected'} />
          ))}
          <Tile key="me" self stream={call.local} user={me} name={me.name} muted={call.muted} sharing={call.sharing} showVideo={!call.camOff} />
        </AnimatePresence>
      </div>
      <div className="call__controls">
        <IconButton label={call.muted ? 'Включить микрофон' : 'Выключить микрофон'} className={`icon-btn--big ${call.muted ? 'is-off' : ''}`} onClick={call.toggleMute}>
          {call.muted ? <MicOff size={24} /> : <Mic size={24} />}
        </IconButton>
        <IconButton label={call.camOff ? 'Включить камеру' : 'Выключить камеру'} className={`icon-btn--big ${call.camOff ? 'is-off' : ''}`} onClick={call.toggleCamera}>
          {call.camOff ? <VideoOff size={24} /> : <Video size={24} />}
        </IconButton>
        {navigator.mediaDevices?.getDisplayMedia && (
          <IconButton label="Показать экран" className={`icon-btn--big ${call.sharing ? 'is-on' : ''}`} onClick={call.toggleShare}><MonitorUp size={24} /></IconButton>
        )}
        <IconButton label="Завершить" className="icon-btn--big icon-btn--danger" onClick={call.hangup}><PhoneOff size={24} /></IconButton>
      </div>
    </motion.div>
  );
}
