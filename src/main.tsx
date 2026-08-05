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

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AuthModalProvider>
      <App />
    </AuthModalProvider>
  </BrowserRouter>
);
