import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../../lib/api.js';
import { socket } from '../../lib/socket.js';
import { toastError } from '../../store/ui.js';
import { Button, Empty } from '../../components/ui.jsx';
import { StoriesRow } from '../stories/StoriesRow.jsx';
import { PostComposer } from './PostComposer.jsx';
import { Post } from './Post.jsx';
import { Sticker } from '../stickers/packs.jsx';

export function Feed({ me }) {
  const [tab, setTab] = useState('all');
  const [data, setData] = useState({ posts: null, more: false });
  const [fresh, setFresh] = useState(false);

  const load = useCallback(() => {
    setFresh(false);
    api.get(`/posts?feed=${tab}`).then(setData).catch(toastError);
  }, [tab]);

  useEffect(() => {
    setData({ posts: null, more: false });
    load();
  }, [load]);

  useEffect(() => {
    const onNew = ({ userId }) => userId !== me.id && setFresh(true);
    socket.on('post:new', onNew);
    return () => socket.off('post:new', onNew);
  }, [me.id]);

  async function older() {
    const r = await api.get(`/posts?feed=${tab}&before=${data.posts.at(-1).id}`).catch(toastError);
    if (r) setData((d) => ({ posts: [...d.posts, ...r.posts], more: r.more }));
  }

  return (
    <div className="page">
      <div className="column">
        <header className="page__head">
          <h1>Лента</h1>
          <div className="tabs" role="tablist">
            {[['all', 'Все'], ['following', 'Подписки']].map(([id, title]) => (
              <button type="button" role="tab" aria-selected={tab === id} key={id} onClick={() => setTab(id)}>
                {title}
                {tab === id && <motion.i layoutId="feed-tab" />}
              </button>
            ))}
          </div>
        </header>
        <StoriesRow me={me} />
        <PostComposer me={me} onPosted={(post) => setData((d) => ({ ...d, posts: [post, ...(d.posts || [])] }))} />
        <AnimatePresence>
          {fresh && (
            <motion.button type="button" className="fresh" onClick={load} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
              Показать новые посты
            </motion.button>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {data.posts?.map((p) => (
            <Post key={p.id} post={p} me={me} onDelete={(id) => setData((d) => ({ ...d, posts: d.posts.filter((x) => x.id !== id) }))} />
          ))}
        </AnimatePresence>
        {data.posts?.length === 0 && (
          <Empty title={tab === 'all' ? 'Лента пока пустая' : 'Вы ещё ни на кого не подписаны'} art={<div className="empty__sticker"><Sticker id="petya:sleep" /></div>}>
            <p>{tab === 'all' ? 'Опубликуйте первый пост.' : 'Найдите людей в разделе «Люди».'}</p>
          </Empty>
        )}
        {data.more && <Button variant="soft" onClick={older}>Показать ещё</Button>}
      </div>
    </div>
  );
}
