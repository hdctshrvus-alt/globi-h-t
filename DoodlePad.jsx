import { useEffect, useRef, useState } from 'react';
import { Eraser, Undo2 } from 'lucide-react';
import { Button, IconButton, Modal } from '../../components/ui.jsx';

const COLORS = ['#1b1464', '#2f37f5', '#ff5a36', '#19c59f', '#ffd23f', '#e0338a'];
const SIZE = 640;

export function DoodlePad({ open, onClose, onSend }) {
  const canvas = useRef(null);
  const strokes = useRef([]);
  const current = useRef(null);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(10);

  function draw() {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const s of strokes.current) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1]);
      ctx.stroke();
    }
  }

  const attach = (el) => {
    canvas.current = el;
    if (el) draw();
  };
  useEffect(() => {
    if (open) strokes.current = [];
  }, [open]);

  const point = (e) => {
    const box = canvas.current.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * SIZE, ((e.clientY - box.top) / box.height) * SIZE];
  };

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    current.current = { color, width, points: [point(e)] };
    strokes.current.push(current.current);
    draw();
  }
  function move(e) {
    if (!current.current) return;
    current.current.points.push(point(e));
    draw();
  }

  return (
    <Modal open={open} onClose={onClose} title="Рисунок">
      <canvas ref={attach} className="doodle" width={SIZE} height={SIZE} onPointerDown={down} onPointerMove={move} onPointerUp={() => (current.current = null)} onPointerCancel={() => (current.current = null)} />
      <div className="doodle__tools">
        {COLORS.map((c) => (
          <button type="button" key={c} className={`swatch ${c === color ? 'is-on' : ''}`} style={{ background: c }} aria-label="Цвет" onClick={() => setColor(c)} />
        ))}
        <input type="range" min="3" max="48" value={width} onChange={(e) => setWidth(Number(e.target.value))} aria-label="Толщина" />
        <IconButton label="Ластик" onClick={() => setColor('#ffffff')}><Eraser size={20} /></IconButton>
        <IconButton label="Отменить" onClick={() => { strokes.current.pop(); draw(); }}><Undo2 size={20} /></IconButton>
      </div>
      <Button onClick={() => strokes.current.length && canvas.current.toBlob((b) => onSend(b), 'image/png')}>Отправить рисунок</Button>
    </Modal>
  );
}
