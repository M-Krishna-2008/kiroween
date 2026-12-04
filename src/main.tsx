import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SectionErrorBoundary } from './components/SectionErrorBoundary';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SectionErrorBoundary label="Kiroween application">
      <App />
    </SectionErrorBoundary>
  </StrictMode>
);
