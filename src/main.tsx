import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { AuthModalProvider } from './contexts/AuthModalContext'

createRoot(document.getElementById("root")!).render(
  <AuthModalProvider>
    <App />
  </AuthModalProvider>
);
