import { useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { useUi } from '../../store/ui.js';

const COLORS = ['#2f37f5', '#ff5a36', '#19c59f', '#ffd23f', '#e0338a', '#7a3cf0'];
const rnd = (a, b) => a + Math.random() * (b - a);

function Burst({ kind }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: kind === 'hearts' ? 28 : 70 }, (_, i) => ({
        x: rnd(-50, 50),
        peak: rnd(20, 85),
        spin: rnd(-540, 540),
        size: rnd(8, 16),
        color: COLORS[i % COLORS.length],
        delay: rnd(0, 0.25),
      })),
    [kind],
  );
  return pieces.map((p, i) =>
    kind === 'hearts' ? (
      <motion.span key={i} className="fx__heart" style={{ left: `${50 + p.x}%`, fontSize: p.size * 2.4 }} initial={{ y: '10vh', opacity: 1 }} animate={{ y: `-${p.peak + 20}vh`, x: [0, p.x, -p.x / 2], opacity: [1, 1, 0] }} transition={{ duration: 2.4, delay: p.delay * 3, ease: 'easeOut' }}>
        ❤️
      </motion.span>
    ) : (
      <motion.i key={i} className="fx__bit" style={{ width: p.size, height: p.size * (i % 3 ? 0.5 : 1), background: p.color, borderRadius: i % 3 ? 2 : '50%' }} initial={{ x: 0, y: 0 }} animate={{ x: `${p.x}vw`, y: [0, `-${p.peak}vh`, '20vh'], rotate: p.spin }} transition={{ duration: 2.2, delay: p.delay, ease: [0.2, 0.7, 0.4, 1], times: [0, 0.45, 1] }} />
    ),
  );
}

export function Effects() {
  const effect = useUi((s) => s.effect);
  useEffect(() => {
    if (!effect) return;
    const id = setTimeout(() => useUi.setState({ effect: null }), 3200);
    return () => clearTimeout(id);
  }, [effect]);
  if (!effect || effect.kind === 'slam') return null;
  return (
    <div className="fx" aria-hidden="true" key={effect.key}>
      <Burst kind={effect.kind} />
    </div>
  );
}
