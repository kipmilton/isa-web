import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { AuthModalProvider } from './contexts/AuthModalContext'
import { BrowserRouter } from 'react-router-dom'

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AuthModalProvider>
      <App />
    </AuthModalProvider>
  </BrowserRouter>
);
