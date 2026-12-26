import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Play } from 'lucide-react';
import { seconds } from '../../lib/format.js';
import { spring } from '../../components/ui.jsx';

export function CircleMessage({ data }) {
  const video = useRef(null);
  const [on, setOn] = useState(false);
  const [progress, setProgress] = useState(0);

  const toggle = () => (on ? video.current.pause() : video.current.play().catch(() => {}));

  return (
    <motion.button type="button" className="circle" onClick={toggle} animate={{ scale: on ? 1.18 : 1 }} transition={spring} aria-label="Кружочек">
      <video
        ref={video}
        src={`${data.url}#t=0.1`}
        preload="metadata"
        playsInline
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setProgress(0)}
        onTimeUpdate={(e) => setProgress(e.target.currentTime / (data.duration || 1))}
      />
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48.5" pathLength="100" style={{ strokeDashoffset: 100 - Math.min(1, progress) * 100 }} />
      </svg>
      {!on && <span className="circle__play"><Play size={22} fill="currentColor" /></span>}
      <span className="circle__time">{seconds(data.duration)}</span>
    </motion.button>
  );
}
