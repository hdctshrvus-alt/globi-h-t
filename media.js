import { useEffect, useRef, useState } from 'react';
import { audioContext } from './sound.js';

export function pickMime(kind) {
  const list =
    kind === 'audio'
      ? ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4'];
  return list.find((t) => window.MediaRecorder?.isTypeSupported(t));
}

/** Следит за громкостью потока и вызывает onLevel(0..1) на каждом кадре. */
export function watchLevel(stream, onLevel) {
  if (!stream?.getAudioTracks().length) return () => {};
  const ac = audioContext();
  const source = ac.createMediaStreamSource(stream);
  const analyser = ac.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let frame;
  const loop = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
    frame = requestAnimationFrame(loop);
  };
  loop();
  return () => {
    cancelAnimationFrame(frame);
    source.disconnect();
  };
}

/** Пишет громкость в CSS-переменную --level у элемента, без перерисовок React. */
export function useLevel(stream) {
  const ref = useRef(null);
  useEffect(() => watchLevel(stream, (l) => ref.current?.style.setProperty('--level', l.toFixed(3))), [stream]);
  return ref;
}

export function downsample(values, count) {
  if (!values.length) return Array(count).fill(0.1);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * values.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * values.length) / count));
    return Math.max(...values.slice(from, to));
  });
}

/**
 * Запись голоса или кружочка. start() запрашивает доступ, stop() отдаёт {blob, duration, peaks},
 * cancel() всё выбрасывает.
 */
export function useRecorder(kind, maxSeconds) {
  const [stream, setStream] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState([]);
  const state = useRef(null);
  const starting = useRef(false);
  const alive = useRef(true);

  const cleanup = () => {
    const s = state.current;
    if (!s) return;
    clearInterval(s.timer);
    s.unwatch();
    s.stream.getTracks().forEach((t) => t.stop());
    state.current = null;
    setStream(null);
    setElapsed(0);
    setLevels([]);
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cleanup();
    };
  }, []);

  async function start() {
    if (state.current || starting.current) return false;
    const mimeType = pickMime(kind);
    if (!navigator.mediaDevices?.getUserMedia || !mimeType) throw new Error('Этот браузер не умеет записывать');
    starting.current = true;
    const constraints =
      kind === 'audio'
        ? { audio: { echoCancellation: true, noiseSuppression: true } }
        : { audio: true, video: { width: 480, height: 480, facingMode: 'user' } };
    const media = await navigator.mediaDevices.getUserMedia(constraints).finally(() => (starting.current = false));
    // Пока спрашивали доступ, чат могли закрыть.
    if (!alive.current) {
      media.getTracks().forEach((t) => t.stop());
      return false;
    }
    const recorder = new MediaRecorder(media, { mimeType, videoBitsPerSecond: 800_000 });
    const chunks = [];
    const all = [];
    let level = 0;
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const startedAt = Date.now();
    const s = {
      recorder,
      chunks,
      all,
      stream: media,
      startedAt,
      mimeType,
      unwatch: watchLevel(media, (l) => (level = Math.max(level, l))),
      timer: setInterval(() => {
        all.push(level);
        level = 0;
        setLevels(all.slice(-48));
        const secs = (Date.now() - startedAt) / 1000;
        setElapsed(secs);
        if (maxSeconds && secs >= maxSeconds) {
          s.onLimit?.();
          s.onLimit = null;
        }
      }, 80),
    };
    state.current = s;
    recorder.start(250);
    setStream(media);
    return true;
  }

  function stop() {
    const s = state.current;
    if (!s || s.recorder.state === 'inactive') return Promise.resolve(null);
    return new Promise((resolve) => {
      s.recorder.onstop = () => {
        const result = {
          blob: new Blob(s.chunks, { type: s.mimeType.split(';')[0] }),
          duration: (Date.now() - s.startedAt) / 1000,
          peaks: downsample(s.all, 40),
        };
        cleanup();
        resolve(result);
      };
      s.recorder.stop();
    });
  }

  const onLimit = (fn) => state.current && (state.current.onLimit = fn);

  return { start, stop, cancel: cleanup, stream, elapsed, levels, onLimit };
}

/** Уменьшает большие фото перед загрузкой, чтобы не тратить трафик и место на сервере. */
export async function shrinkImage(file, max = 1600) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
}
