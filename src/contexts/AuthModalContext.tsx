import React, { createContext, useContext, useState } from 'react';

interface AuthModalContextType {
  showAuthModal: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export const AuthModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [showAuthModal, setShowAuthModal] = useState(false);

  const openAuthModal = () => {
    // Navigate directly to the new dedicated /auth page
    if (typeof window !== 'undefined') {
      window.location.href = '/auth';
    } else {
      setShowAuthModal(true);
    }
  };

  return (
    <AuthModalContext.Provider value={{ showAuthModal, openAuthModal, closeAuthModal: () => setShowAuthModal(false) }}>
      {children}
    </AuthModalContext.Provider>
  );
};

export const useAuthModal = () => {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error('useAuthModal must be used within AuthModalProvider');
  }
  return context;
};
