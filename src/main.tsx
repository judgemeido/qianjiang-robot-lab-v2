import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { preloadLabAssets } from './core/asset-loader';
import './styles/endfield-tokens.css';
import './styles/endfield-kit.css';
import './styles/app.css';
void preloadLabAssets();
const root=document.getElementById('root');if(!root)throw new Error('Missing #root mount point');createRoot(root).render(<StrictMode><App/></StrictMode>);
