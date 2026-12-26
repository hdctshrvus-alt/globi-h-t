import { motion } from 'motion/react';
import { api } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { toastError } from '../../store/ui.js';

export function PollMessage({ message, myId }) {
  const { options, votes = [] } = message.data;
  const mine = votes.find((v) => v.userId === myId)?.option;
  const vote = (option) => api.post(`/messages/${message.id}/vote`, { option }).catch(toastError);

  return (
    <div className="poll">
      <strong>{message.text}</strong>
      {options.map((o, i) => {
        const n = votes.filter((v) => v.option === i).length;
        const pct = mine === undefined || !votes.length ? 0 : Math.round((n / votes.length) * 100);
        return (
          <button type="button" key={i} className={`poll__option ${mine === i ? 'is-mine' : ''}`} onClick={() => vote(i)}>
            <motion.span className="poll__fill" initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 16 }} />
            <span>{o}</span>
            {mine !== undefined && <b>{pct}%</b>}
          </button>
        );
      })}
      <small>{votes.length} {plural(votes.length, 'голос', 'голоса', 'голосов')}</small>
    </div>
  );
}
