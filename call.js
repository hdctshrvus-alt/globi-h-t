import { create } from 'zustand';
import { api } from '../lib/api.js';
import { socket } from '../lib/socket.js';
import { createPeer } from '../lib/rtc.js';
import { ringtone } from '../lib/sound.js';
import { useUi } from './ui.js';

const connections = new Map(); // socketId -> peer
let stopRing = () => {};
let iceServers = null;
let camera = null; // дорожка камеры
let screen = null; // дорожка демонстрации экрана
let mic = null;

const toast = (t) => useUi.getState().toast(t);
const videoTrack = () => screen || (camera?.enabled ? camera : null);
const tracks = () => ({ audio: mic, video: videoTrack() });

const IDLE = {
  status: 'idle', // idle | incoming | joining | active
  chatId: null,
  title: '',
  from: null,
  video: false,
  local: null,
  peers: {},
  muted: false,
  camOff: true,
  sharing: false,
  startedAt: 0,
  minimized: false,
};

function ring(outgoing) {
  stopRing();
  stopRing = ringtone(outgoing);
}
function silence() {
  stopRing();
  stopRing = () => {};
}

export const useCall = create((set, get) => {
  const patchPeer = (id, patch) => set((s) => (s.peers[id] ? { peers: { ...s.peers, [id]: { ...s.peers[id], ...patch } } } : s));

  const addPeer = (socketId, userId) => {
    const peer = createPeer({
      iceServers,
      send: (data) => socket.emit('call:signal', { chatId: get().chatId, to: socketId, data }),
      onStream: (stream) => patchPeer(socketId, { stream }),
      onState: (state) => {
        patchPeer(socketId, { state });
        if (state === 'connected') {
          silence();
          if (!get().startedAt) set({ startedAt: Date.now() });
        }
        if (state === 'failed') toast('Не удалось соединиться. Возможно, сети нужен TURN-сервер.');
      },
    });
    connections.set(socketId, peer);
    set((s) => ({ peers: { ...s.peers, [socketId]: { userId, state: 'new', camOff: !s.video } } }));
    return peer;
  };

  const dropPeer = (socketId) => {
    connections.get(socketId)?.close();
    connections.delete(socketId);
    set((s) => {
      const peers = { ...s.peers };
      delete peers[socketId];
      return { peers };
    });
  };

  const teardown = () => {
    silence();
    connections.forEach((p) => p.close());
    connections.clear();
    [mic, camera, screen].forEach((t) => t?.stop());
    mic = camera = screen = null;
    set(IDLE);
  };

  const preview = () => set({ local: new MediaStream([mic, videoTrack()].filter(Boolean)) });

  const media = () => {
    const { chatId, muted, camOff, sharing } = get();
    socket.emit('call:media', { chatId, muted, camOff, sharing });
  };

  const sendVideo = async () => {
    await Promise.all([...connections.values()].map((p) => p.replace('video', videoTrack())));
    preview();
    set({ camOff: !videoTrack(), sharing: !!screen });
    media();
  };

  async function join(chatId, video, answer) {
    set({ status: 'joining', chatId, video });
    try {
      iceServers ||= (await api.get('/config')).iceServers;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      if (!stream) toast('Нет доступа к микрофону: вас не будет слышно');
      mic = stream?.getAudioTracks()[0] || null;
      if (video) {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }).catch(() => null);
        if (!cam) toast('Камера недоступна, звоним без видео');
        camera = cam?.getVideoTracks()[0] || null;
      }
      // Пока спрашивали доступ, звонок могли отменить.
      if (get().status !== 'joining' || get().chatId !== chatId) return teardown();
      const res = await socket.timeout(8000).emitWithAck('call:join', { chatId, video, answer });
      if (res.error) throw new Error(res.error);
      if (get().status !== 'joining' || get().chatId !== chatId) {
        socket.emit('call:leave', { chatId });
        return;
      }
      set({ status: 'active', camOff: !videoTrack() });
      preview();
      for (const p of res.peers) addPeer(p.socketId, p.userId).offer(tracks());
      if (!res.peers.length) ring(true);
      media();
    } catch (e) {
      toast(e.message || 'Звонок не получился');
      socket.emit('call:leave', { chatId });
      teardown();
    }
  }

  socket.on('call:ring', ({ chatId, video, from, title }) => {
    if (get().status !== 'idle') return chatId !== get().chatId && toast(`Вам звонят: ${title}`);
    set({ ...IDLE, status: 'incoming', chatId, video, from, title });
    ring(false);
  });
  socket.on('call:answered', ({ chatId }) => {
    if (get().status === 'incoming' && get().chatId === chatId) teardown();
  });
  socket.on('call:ended', ({ chatId }) => {
    if (get().chatId === chatId) teardown();
  });
  socket.on('call:peer-joined', ({ chatId, socketId, userId }) => {
    if (chatId !== get().chatId || get().status !== 'active') return;
    silence();
    addPeer(socketId, userId);
    media();
  });
  socket.on('call:peer-left', ({ socketId }) => dropPeer(socketId));
  socket.on('call:signal', ({ chatId, from, userId, data }) => {
    if (chatId !== get().chatId) return;
    const peer = connections.get(from) || addPeer(from, userId);
    peer.signal(data, tracks).catch((e) => console.warn('rtc', e));
  });
  socket.on('call:media', ({ socketId, ...state }) => patchPeer(socketId, state));
  socket.on('disconnect', () => {
    if (get().status !== 'idle') {
      toast('Связь прервалась, звонок завершён');
      teardown();
    }
  });

  return {
    ...IDLE,
    start(chatId, title, video) {
      if (get().status !== 'idle') return toast('Сначала завершите текущий звонок');
      if (!window.RTCPeerConnection || !navigator.mediaDevices) return toast('Звонки работают только по HTTPS');
      set({ ...IDLE, title });
      join(chatId, video, false);
    },
    accept(video) {
      silence();
      join(get().chatId, video, true);
    },
    decline() {
      socket.emit('call:decline', { chatId: get().chatId });
      teardown();
    },
    hangup() {
      socket.emit('call:leave', { chatId: get().chatId });
      teardown();
    },
    toggleMute() {
      if (!mic) return;
      mic.enabled = !mic.enabled;
      set({ muted: !mic.enabled });
      media();
    },
    async toggleCamera() {
      if (camera) camera.enabled = !camera.enabled;
      else {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null);
        if (!stream) return toast('Камера недоступна');
        camera = stream.getVideoTracks()[0];
      }
      await sendVideo();
    },
    async toggleShare() {
      if (screen) {
        screen.stop();
        screen = null;
        return sendVideo();
      }
      const stream = await navigator.mediaDevices.getDisplayMedia?.({ video: true }).catch(() => null);
      if (!stream) return;
      screen = stream.getVideoTracks()[0];
      screen.onended = () => {
        screen = null;
        sendVideo();
      };
      await sendVideo();
    },
    setMinimized: (minimized) => set({ minimized }),
  };
});
