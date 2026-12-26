import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, MessageCircle, SendHorizontal, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { navigate } from '../../lib/router.js';
import { ago } from '../../lib/format.js';
import { sfx } from '../../lib/sound.js';
import { toastError, useUi } from '../../store/ui.js';
import { Avatar } from '../../components/Avatar.jsx';
import { IconButton } from '../../components/ui.jsx';

export function Post({ post, me, onDelete }) {
  const [like, setLike] = useState({ liked: post.liked, likes: post.likes });
  const [burst, setBurst] = useState(0);
  const [comments, setComments] = useState(null);
  const [count, setCount] = useState(post.comments);
  const [text, setText] = useState('');

  async function toggleLike() {
    if (!like.liked) sfx.pop();
    setLike((l) => ({ liked: !l.liked, likes: l.likes + (l.liked ? -1 : 1) }));
    try {
      setLike(await api.post(`/posts/${post.id}/like`));
    } catch (e) {
      toastError(e);
    }
  }

  function doubleTap() {
    setBurst(Date.now());
    if (!like.liked) toggleLike();
  }

  async function toggleComments() {
    if (comments) return setComments(null);
    api.get(`/posts/${post.id}/comments`).then((r) => setComments(r.comments)).catch(toastError);
  }

  async function addComment(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const r = await api.post(`/posts/${post.id}/comments`, { text });
      setComments(r.comments);
      setCount(r.comments.length);
      setText('');
    } catch (err) {
      toastError(err);
    }
  }

  return (
    <motion.article className="post" layout="position" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -60 }}>
      <header>
        <button type="button" onClick={() => navigate(`/u/${post.author.username}`)}>
          <Avatar user={post.author} size={46} />
          <span><b>{post.author.name}</b><small>{ago(post.createdAt)}</small></span>
        </button>
        {post.author.id === me.id && (
          <IconButton label="Удалить пост" onClick={() => api.del(`/posts/${post.id}`).then(() => onDelete(post.id)).catch(toastError)}><Trash2 size={18} /></IconButton>
        )}
      </header>
      <div className="post__content" onDoubleClick={doubleTap} onMouseDown={(e) => e.detail > 1 && e.preventDefault()}>
        {post.text && <p className={post.text.length < 90 && !post.images.length ? 'is-loud' : ''}>{post.text}</p>}
        {post.images.length > 0 && (
          <div className={`post__images post__images--${post.images.length}`}>
            {post.images.map((url) => (
              <img key={url} src={url} alt="" loading="lazy" onClick={() => post.images.length > 1 && useUi.setState({ lightbox: url })} />
            ))}
          </div>
        )}
        <AnimatePresence>
          {burst > 0 && (
            <motion.span key={burst} className="post__burst" initial={{ scale: 0, rotate: -25, opacity: 1 }} animate={{ scale: [0, 1.4, 1.1], rotate: [-25, 8, 0], opacity: [1, 1, 0] }} transition={{ duration: 0.9, times: [0, 0.4, 1] }} onAnimationComplete={() => setBurst(0)}>
              <Heart size={96} fill="#ff3d6e" stroke="#1b1464" strokeWidth={1.5} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="post__bar">
        <motion.button type="button" className={like.liked ? 'is-liked' : ''} onClick={toggleLike} whileTap={{ scale: 0.8 }} aria-pressed={like.liked}>
          <motion.span key={String(like.liked)} initial={{ scale: like.liked ? 1.8 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 10 }}>
            <Heart size={21} fill={like.liked ? 'currentColor' : 'none'} />
          </motion.span>
          {like.likes || 'Нравится'}
        </motion.button>
        <button type="button" onClick={toggleComments} aria-expanded={!!comments}>
          <MessageCircle size={21} /> {count || 'Обсудить'}
        </button>
      </div>
      <AnimatePresence>
        {comments && (
          <motion.div className="comments" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {comments.map((c) => (
              <div key={c.id} className="comment">
                <Avatar user={c.author} size={30} />
                <p><b>{c.author.name}</b>{c.text}</p>
              </div>
            ))}
            <form onSubmit={addComment}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ваш комментарий" aria-label="Комментарий" maxLength={1000} />
              <IconButton label="Отправить комментарий" type="submit"><SendHorizontal size={19} /></IconButton>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
