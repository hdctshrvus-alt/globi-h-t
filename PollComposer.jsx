import { useState } from 'react';
import { Button, Modal } from '../../components/ui.jsx';

export function PollComposer({ open, onClose, onSend }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  async function submit(e) {
    e.preventDefault();
    const filled = options.map((o) => o.trim()).filter(Boolean);
    if (await onSend({ type: 'poll', text: question, data: { options: filled } })) {
      setQuestion('');
      setOptions(['', '']);
      onClose();
    }
  }

  function setOption(i, value) {
    const next = options.map((o, j) => (j === i ? value : o));
    if (i === next.length - 1 && value && next.length < 8) next.push('');
    setOptions(next);
  }

  return (
    <Modal open={open} onClose={onClose} title="Опрос">
      <form className="form" onSubmit={submit}>
        <label>Вопрос<input value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={300} placeholder="Куда идём в субботу?" /></label>
        {options.map((o, i) => (
          <input key={i} value={o} onChange={(e) => setOption(i, e.target.value)} maxLength={100} placeholder={`Вариант ${i + 1}`} aria-label={`Вариант ${i + 1}`} />
        ))}
        <Button type="submit">Отправить опрос</Button>
      </form>
    </Modal>
  );
}
