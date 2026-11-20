import './services/monitoring';
import { ErrorBoundary } from '@sentry/react';
import { initializeAnalytics } from './services/analyticsService';
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { AuthModalProvider } from './contexts/AuthModalContext'
import { BrowserRouter } from 'react-router-dom'

const updateViewportHeight = () => {
  const height = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty("--app-height", `${height}px`);
};

updateViewportHeight();
window.visualViewport?.addEventListener("resize", updateViewportHeight);
window.visualViewport?.addEventListener("scroll", updateViewportHeight);
window.addEventListener("resize", updateViewportHeight);

initializeAnalytics();
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary><BrowserRouter>
    <AuthModalProvider>
      <App />
    </AuthModalProvider>
  </BrowserRouter></ErrorBoundary>
);
