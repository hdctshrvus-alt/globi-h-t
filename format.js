const time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
const dayMonth = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });
const short = new Intl.DateTimeFormat('ru', { day: '2-digit', month: '2-digit' });

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

export const clock = (ts) => time.format(ts);

export function dayLabel(ts) {
  if (sameDay(ts, Date.now())) return 'Сегодня';
  if (sameDay(ts, Date.now() - 86_400_000)) return 'Вчера';
  return dayMonth.format(ts);
}

export const listTime = (ts) => (sameDay(ts, Date.now()) ? clock(ts) : short.format(ts));

export function ago(ts) {
  const min = Math.floor((Date.now() - ts) / 60_000);
  if (min < 1) return 'только что';
  if (min < 60) return `${min} мин назад`;
  if (min < 1440) return `${Math.floor(min / 60)} ч назад`;
  return dayMonth.format(ts);
}

export function presence(user) {
  if (!user) return '';
  if (user.online) return 'в сети';
  return `был(а) ${ago(user.lastSeen)}`;
}

export const seconds = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function fileSize(b) {
  if (b < 1024) return `${b} Б`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} КБ`;
  return `${(b / 1024 / 1024).toFixed(1)} МБ`;
}

export function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** Короткое описание сообщения для списка чатов и цитат. */
export function preview(m) {
  if (!m) return 'Напишите первым';
  if (m.deleted) return 'Сообщение удалено';
  const labels = {
    voice: 'Голосовое',
    circle: 'Кружочек',
    image: 'Фото',
    video: 'Видео',
    doodle: 'Рисунок',
    file: 'Файл',
    sticker: 'Стикер',
    nudge: 'Встряска',
    system: 'Изменения в группе',
  };
  if (m.type === 'call') return m.data?.missed ? 'Пропущенный звонок' : 'Звонок';
  if (m.type === 'poll') return `Опрос: ${m.text}`;
  return labels[m.type] || m.text;
}
