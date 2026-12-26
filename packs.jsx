/* Оригинальные стикеры «Гама»: пельмень Петя и громкие слова. Всё нарисовано в SVG. */
const INK = '#1b1464';
const line = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' };

const Heart = ({ x, y, s = 1, className }) => (
  <g className={className}>
    <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 6C-14 -4 -8 -16 0 -8C8 -16 14 -4 0 6Z" fill="#ff3d6e" stroke={INK} strokeWidth={3 / s} strokeLinejoin="round" />
  </g>
);

const dotEyes = (
  <g className="st-blink">
    <circle cx="44" cy="62" r="5" fill={INK} />
    <circle cx="76" cy="62" r="5" fill={INK} />
  </g>
);

const FACES = {
  hi: (
    <>
      {dotEyes}
      <path d="M48 76q12 12 24 0" {...line} />
      <g className="st-wave"><path d="M104 70q14 -8 8 -26" {...line} /><circle cx="112" cy="42" r="7" fill="#ffe2b0" stroke={INK} strokeWidth="4" /></g>
    </>
  ),
  joy: (
    <>
      <path d="M36 64q8 -10 16 0M68 64q8 -10 16 0" {...line} />
      <path d="M42 74h36q-4 22 -18 22t-18 -22Z" fill="#8c1d40" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 90q10 -8 20 0" fill="#ff7a9a" />
    </>
  ),
  love: (
    <>
      <Heart x={44} y={62} s={0.95} className="st-beat" />
      <Heart x={76} y={62} s={0.95} className="st-beat" />
      <path d="M48 78q12 14 24 0" {...line} />
      <Heart x={100} y={30} s={0.8} className="st-rise" />
      <Heart x={20} y={36} s={0.6} className="st-rise st-late" />
    </>
  ),
  cry: (
    <>
      <path d="M36 58l16 6M84 58l-16 6" {...line} />
      <path d="M46 86q14 -12 28 0" {...line} />
      <path className="st-tear" d="M42 70q-9 14 0 17q9 -3 0 -17Z" fill="#6fd0ff" stroke={INK} strokeWidth="3" />
      <path className="st-tear st-late" d="M78 70q-9 14 0 17q9 -3 0 -17Z" fill="#6fd0ff" stroke={INK} strokeWidth="3" />
    </>
  ),
  angry: (
    <>
      <path d="M34 50l20 9M86 50l-20 9" {...line} />
      {dotEyes}
      <path d="M46 86l7 -6l7 6l7 -6l7 6" {...line} />
      <g className="st-beat"><path d="M94 26l6 8l8 -6M94 42l6 -8l8 6" fill="none" stroke="#ff3b30" strokeWidth="4" strokeLinecap="round" /></g>
    </>
  ),
  sleep: (
    <>
      <path d="M36 62q8 6 16 0M68 62q8 6 16 0" {...line} />
      <ellipse className="st-beat" cx="60" cy="82" rx="6" ry="7" fill="#8c1d40" stroke={INK} strokeWidth="3" />
      <g fill={INK} fontFamily="'Unbounded Variable', sans-serif" fontWeight="800">
        <text className="st-rise" x="88" y="38" fontSize="16">z</text>
        <text className="st-rise st-late" x="100" y="26" fontSize="22">z</text>
      </g>
    </>
  ),
  shock: (
    <>
      <circle cx="44" cy="60" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="76" cy="60" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="44" cy="60" r="3" fill={INK} /><circle cx="76" cy="60" r="3" fill={INK} />
      <ellipse cx="60" cy="86" rx="9" ry="12" fill="#8c1d40" stroke={INK} strokeWidth="4" />
    </>
  ),
  cool: (
    <>
      <path d="M30 56h60M34 56q2 18 13 15t9 -15M64 56q-2 12 9 15t13 -15" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 84q12 8 24 -3" {...line} />
      <path className="st-beat" d="M102 28l3 9l9 3l-9 3l-3 9l-3 -9l-9 -3l9 -3Z" fill="#ffd23f" stroke={INK} strokeWidth="3" />
    </>
  ),
};

function Petya({ mood }) {
  return (
    <svg viewBox="0 0 124 124" className={`st st-petya st-${mood}`}>
      <g className="st-body">
        <path d="M10 82C8 58 22 40 32 38q2 -16 16 -13q10 -14 24 -1q14 -5 17 14c14 6 26 24 23 44c-3 22 -26 28 -52 28S12 104 10 82Z" fill={mood === 'angry' ? '#ffc0a0' : '#ffe2b0'} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <path d="M34 39q8 3 10 11M49 26q6 8 5 17M72 24q-5 8 -3 18M89 39q-9 4 -10 12" {...line} strokeWidth="3" opacity=".55" />
        <ellipse cx="30" cy="80" rx="7" ry="4.5" fill="#ff8a7a" opacity=".7" />
        <ellipse cx="90" cy="80" rx="7" ry="4.5" fill="#ff8a7a" opacity=".7" />
        {FACES[mood]}
      </g>
    </svg>
  );
}

const WORDS = {
  aaa: { text: ['АААА'], bg: '#ff5a36', fg: '#fff', anim: 'shake' },
  nu: { text: ['ну', 'всё'], bg: '#2f37f5', fg: '#fff', anim: 'tilt' },
  call: { text: ['го', 'звонить'], bg: '#19c59f', fg: INK, anim: 'ring' },
  thanks: { text: ['спс'], bg: '#ffd23f', fg: INK, anim: 'bounce' },
  ok: { text: ['ок'], bg: '#fff', fg: INK, anim: 'bounce' },
  mda: { text: ['мда'], bg: '#b8bdd6', fg: INK, anim: 'sink' },
  morning: { text: ['доброе', 'утро'], bg: '#ffb4d0', fg: INK, anim: 'tilt' },
  ura: { text: ['УРА!'], bg: '#7a3cf0', fg: '#fff', anim: 'ring' },
};

const BURST = 'M62 6l13 14l19 -6l3 20l20 6l-9 18l12 16l-18 9l1 20l-20 1l-9 17l-16 -11l-17 11l-7 -18l-21 -2l3 -20l-16 -11l13 -16l-8 -18l19 -6l4 -20l19 7Z';

function Word({ id }) {
  const w = WORDS[id];
  const longest = Math.max(...w.text.map((t) => t.length));
  const size = longest > 5 ? 14 : longest > 3 ? 21 : 27;
  return (
    <svg viewBox="0 0 124 124" className={`st st-word st-word--${w.anim}`}>
      <g className="st-body">
        <path d={BURST} fill={w.bg} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <text textAnchor="middle" fill={w.fg} fontFamily="'Unbounded Variable', sans-serif" fontWeight="900" fontSize={size}>
          {w.text.map((t, i) => (
            <tspan key={t} x="62" y={62 + size * 0.35 + (i - (w.text.length - 1) / 2) * size * 1.15}>{t}</tspan>
          ))}
        </text>
      </g>
    </svg>
  );
}

export const PACKS = [
  { id: 'petya', title: 'Пельмень Петя', items: Object.keys(FACES) },
  { id: 'words', title: 'Крики', items: Object.keys(WORDS) },
];

export function Sticker({ id }) {
  const [pack, name] = (id || '').split(':');
  if (pack === 'petya' && FACES[name]) return <Petya mood={name} />;
  if (pack === 'words' && WORDS[name]) return <Word id={name} />;
  return null;
}
