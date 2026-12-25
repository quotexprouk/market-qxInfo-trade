import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installZeroInertiaTouchScroll} from './utils/zeroInertiaTouchScroll';

installZeroInertiaTouchScroll();

createRoot(document.getElementById('root')!).render(<App />);
