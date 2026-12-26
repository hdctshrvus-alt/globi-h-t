import { createRoot } from 'react-dom/client';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/golos-text';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/chat.css';
import './styles/composer.css';
import './styles/stickers.css';
import './styles/feed.css';
import './styles/stories.css';
import './styles/call.css';
import './styles/auth.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
