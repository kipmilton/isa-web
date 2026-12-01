import './services/monitoring';
import { ErrorBoundary } from '@sentry/react';
import { initializeAnalytics } from './services/analyticsService';
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { AuthModalProvider } from './contexts/AuthModalContext'
import { BrowserRouter } from 'react-router-dom'
import { toast as sonnerToast } from 'sonner'
import { getFriendlyErrorMessage } from './lib/friendlyErrors'

// Global guard so sonner toast.error() never displays raw database or technical errors to users
try {
  const originalSonnerError = sonnerToast.error.bind(sonnerToast);
  (sonnerToast as any).error = (message: any, data?: any) => {
    const friendlyMessage =
      typeof message === 'string' ? getFriendlyErrorMessage(message) : message;
    const friendlyData =
      data && typeof data.description === 'string'
        ? { ...data, description: getFriendlyErrorMessage(data.description) }
        : data;
    return originalSonnerError(friendlyMessage, friendlyData);
  };
} catch {
  // Ignore if sonner exports a frozen object
}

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
