import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/endfield-tokens.css';
import './styles/endfield-kit.css';
import './styles/app.css';
const root=document.getElementById('root');if(!root)throw new Error('Missing #root mount point');createRoot(root).render(<StrictMode><App/></StrictMode>);
