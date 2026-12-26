import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { SendHorizontal, Trash2 } from 'lucide-react';
import { seconds } from '../../lib/format.js';
import { IconButton, spring } from '../../components/ui.jsx';

export const CIRCLE_LIMIT = 60;

export function CircleRecorder({ recorder, onCancel, onSend }) {
  const video = useRef(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = recorder.stream;
  }, [recorder.stream]);

  return (
    <motion.div className="circle-rec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="circle-rec__lens" initial={{ scale: 0.2, y: 200 }} animate={{ scale: 1, y: 0 }} transition={spring}>
        <video ref={video} autoPlay muted playsInline />
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="48.5" pathLength="100" style={{ strokeDashoffset: 100 - (recorder.elapsed / CIRCLE_LIMIT) * 100 }} />
        </svg>
      </motion.div>
      <span className="circle-rec__time"><i className="rec-dot" /> {seconds(recorder.elapsed)}</span>
      <div className="circle-rec__buttons">
        <IconButton label="Удалить запись" className="icon-btn--big" onClick={onCancel}><Trash2 size={24} /></IconButton>
        <IconButton label="Отправить кружочек" className="icon-btn--big icon-btn--accent" onClick={onSend}><SendHorizontal size={26} /></IconButton>
      </div>
    </motion.div>
  );
}
