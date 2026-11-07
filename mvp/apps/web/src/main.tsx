import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth';
import { ThemeProvider } from './theme';
import '@fontsource-variable/manrope';
import './styles.css';
import './operational-ux.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider><ThemeProvider><App /></ThemeProvider></AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

