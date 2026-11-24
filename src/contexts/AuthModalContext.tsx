import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import type { User } from "@supabase/supabase-js";
import FloatingAuthModal from "@/components/auth/FloatingAuthModal";

export type AuthModalContextType = "chat" | "gift" | "shop";

export interface OpenAuthModalOptions {
  context?: AuthModalContextType;
  subtitle?: string;
  onSuccess?: (user: User) => void;
}

interface AuthModalContextValue {
  isOpen: boolean;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
});

export const AuthModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [modalContext, setModalContext] = useState<AuthModalContextType>("shop");
  const [customSubtitle, setCustomSubtitle] = useState<string | undefined>(undefined);
  const onSuccessRef = useRef<((user: User) => void) | undefined>(undefined);

  const openAuthModal = useCallback((options?: OpenAuthModalOptions) => {
    setModalContext(options?.context ?? "shop");
    setCustomSubtitle(options?.subtitle);
    onSuccessRef.current = options?.onSuccess;
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    onSuccessRef.current = undefined;
  }, []);

  const handleSuccess = useCallback((user: User) => {
    const callback = onSuccessRef.current;
    onSuccessRef.current = undefined;
    setIsOpen(false);
    if (callback) {
      // Allow modal unmount & auth state propagation to settle before resuming the action
      setTimeout(() => {
        callback(user);
      }, 60);
    }
  }, []);

  return (
    <AuthModalContext.Provider value={{ isOpen, openAuthModal, closeAuthModal }}>
      {children}
      <FloatingAuthModal
        isOpen={isOpen}
        context={modalContext}
        customSubtitle={customSubtitle}
        onClose={closeAuthModal}
        onSuccess={handleSuccess}
      />
    </AuthModalContext.Provider>
  );
};

export const useAuthModal = () => useContext(AuthModalContext);
