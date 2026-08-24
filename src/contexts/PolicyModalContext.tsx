import React, { createContext, useContext, useState } from 'react';
import LegalDocumentDialog from '@/components/legal/LegalDocumentDialog';

type PolicyType = 'terms' | 'privacy' | null;

type PolicyContextShape = {
  openPolicy: (t: Exclude<PolicyType, null>) => void;
};

const PolicyModalContext = createContext<PolicyContextShape | undefined>(undefined);

export const PolicyModalProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [openType, setOpenType] = useState<PolicyType>(null);

  const openPolicy = (t: Exclude<PolicyType, null>) => setOpenType(t);

  return (
    <PolicyModalContext.Provider value={{ openPolicy }}>
      {children}

      <LegalDocumentDialog
        open={!!openType}
        onOpenChange={(open) => { if (!open) setOpenType(null); }}
        docType={openType || 'privacy'}
      />
    </PolicyModalContext.Provider>
  );
};

export const usePolicyModal = () => {
  const ctx = useContext(PolicyModalContext);
  if (!ctx) throw new Error('usePolicyModal must be used within PolicyModalProvider');
  return ctx;
};

export default PolicyModalContext;
