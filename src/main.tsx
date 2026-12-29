import '@fontsource-variable/figtree/wght.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { androidPhone } from './native/phone';
import { phoneStorage } from './store/storage';
import './ui/app.css';

createRoot(document.getElementById('root')!).render(<App storage={phoneStorage()} phone={androidPhone()} />);
