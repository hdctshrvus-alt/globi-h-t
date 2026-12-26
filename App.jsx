import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { useSession } from './store/session.js';
import { Logo, Toasts } from './components/ui.jsx';
import { AuthScreen } from './features/auth/AuthScreen.jsx';
import { Shell } from './features/shell/Shell.jsx';

export default function App() {
  const user = useSession((s) => s.user);
  useEffect(() => {
    useSession.getState().load();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      {user === undefined && <div className="splash"><Logo size={64} live /></div>}
      {user === null && <AuthScreen />}
      {user && <Shell me={user} />}
      <Toasts />
    </MotionConfig>
  );
}
