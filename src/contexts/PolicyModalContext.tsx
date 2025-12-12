import React, { createContext, useContext, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PrivacyPolicy from '@/components/auth/PrivacyPolicy';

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

      <Dialog open={!!openType} onOpenChange={(open) => { if (!open) setOpenType(null); }}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {openType === 'privacy' ? 'MyPlug - Privacy Policy' : 'MyPlug - Terms & Conditions'}
            </DialogTitle>
          </DialogHeader>
          <div className="p-6">
            {openType === 'privacy' ? (
              <PrivacyPolicy userType="customer" />
            ) : (
              <div className="space-y-4 text-sm leading-relaxed">
                <div>
                  <h3 className="text-lg font-semibold">MyPlug Terms of Service</h3>
                  <p><strong>Effective Date:</strong> January 1, 2026</p>
                  <p><strong>Version:</strong> 1.0</p>
                  <p><strong>Last Updated:</strong> December 11, 2025</p>
                </div>
                <p>
                  Welcome to MyPlug! These Terms of Service ("Terms", "ToS") constitute a legally binding agreement between you ("User", "You", or "Your") and MyPlug Technologies Limited ("MyPlug", "we", "us", or "our"), governing your access to and use of the MyPlug AI Shopping Assistant platform, including our mobile applications, website, and messaging interfaces.
                </p>
                <p>
                  <strong>BY ACCESSING OR USING MYPLUG, YOU AGREE TO BE BOUND BY THESE TERMS AND OUR PRIVACY POLICY. IF YOU DO NOT AGREE, PLEASE DO NOT USE THE PLATFORM.</strong>
                </p>
                <h3 className="text-lg font-semibold mt-6">1. ACCEPTANCE OF TERMS</h3>
                <p>By creating an account, browsing products, making purchases, or otherwise using MyPlug, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service, our Privacy Policy, and any additional guidelines or policies posted on the platform. These Terms apply to all users, including casual browsers and registered customers.</p>
                <h3 className="text-lg font-semibold mt-6">2. ABOUT MYPLUG</h3>
                <p>MyPlug is an AI-powered shopping assistant that helps users discover, compare, and purchase products from multiple vendors through a unified platform. We act primarily as a facilitator and marketplace connector. In most transactions, the contract of sale is between you and the vendor, not MyPlug.</p>
                <h3 className="text-lg font-semibold mt-6">3. ELIGIBILITY AND ACCOUNT REGISTRATION</h3>
                <p><strong>3.1 Age Requirements:</strong> You must be at least 18 years old to use MyPlug independently. Users between 13-17 may use with parental consent.</p>
                <p><strong>3.2 Account Responsibility:</strong> You are responsible for maintaining login confidentiality, all activities under your account, and notifying us of unauthorized access. You may maintain only one active account unless authorized.</p>
                <p><strong>3.3 Account Security:</strong> MyPlug is not liable for unauthorized access due to your negligence. Use strong passwords and enable security features.</p>
                <p className="mt-4">(Full terms available on the platform)</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </PolicyModalContext.Provider>
  );
};

export const usePolicyModal = () => {
  const ctx = useContext(PolicyModalContext);
  if (!ctx) throw new Error('usePolicyModal must be used within PolicyModalProvider');
  return ctx;
};

export default PolicyModalContext;
