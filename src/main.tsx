import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import {guardarOrigem} from './utils/origem';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  guardarOrigem();
  registerSW({immediate: true});
}

createRoot(document.getElementById('root')!).render(<App />);
