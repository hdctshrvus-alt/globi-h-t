import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { seconds } from '../../lib/format.js';

let playing = null; // одновременно звучит только одно сообщение

export function VoiceMessage({ data }) {
  const audio = useRef(null);
  const [on, setOn] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rate, setRate] = useState(1);
  const total = data.duration || 1;
  const bars = data.peaks?.length ? data.peaks : Array(40).fill(0.3);

  useEffect(() => () => audio.current?.pause(), []);
  useEffect(() => {
    if (!on) return;
    let frame;
    const tick = () => {
      setProgress(Math.min(1, audio.current.currentTime / total));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [on, total]);

  function toggle() {
    const a = audio.current;
    if (on) return a.pause();
    if (playing && playing !== a) playing.pause();
    playing = a;
    a.playbackRate = rate;
    a.play().catch(() => setOn(false));
  }

  function seek(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const at = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
    audio.current.currentTime = at * total;
    setProgress(at);
    if (!on) toggle();
  }

  function speed() {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    audio.current.playbackRate = next;
  }

  return (
    <div className={`voice ${on ? 'voice--on' : ''}`}>
      <audio ref={audio} src={data.url} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setProgress(0)} />
      <button type="button" className="voice__play" onClick={toggle} aria-label={on ? 'Пауза' : 'Слушать'}>
        {on ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      <div className="voice__body">
        <div className="voice__wave" onClick={seek}>
          {bars.map((v, i) => (
            <i key={i} className={i / bars.length < progress ? 'is-past' : ''} style={{ '--h': Math.max(0.12, v), '--i': i }} />
          ))}
        </div>
        <span className="voice__time">{seconds(on ? progress * total : total)}</span>
      </div>
      <button type="button" className="voice__speed" onClick={speed} aria-label="Скорость">{rate}×</button>
    </div>
  );
}
