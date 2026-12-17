import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { applyThemeAttributes, useThemeStore } from './store/themeStore';
import './styles/globals.css';

applyThemeAttributes(useThemeStore.getState());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

