import { Turnstile } from '@marsidev/react-turnstile';
import { forwardRef, useImperativeHandle, useRef } from 'react';

interface TurnstileComponentProps {
  onVerify: (token: string) => void;
  onError?: () => void;
  onExpire?: () => void;
  size?: 'normal' | 'compact' | 'invisible';
  theme?: 'light' | 'dark' | 'auto';
}

export interface TurnstileRef {
  reset: () => void;
  execute: () => void;
}

export const TurnstileComponent = forwardRef<TurnstileRef, TurnstileComponentProps>(({
  onVerify,
  onError,
  onExpire,
  size = 'normal',
  theme = 'light'
}, ref) => {
  const turnstileRef = useRef<any>(null);

  // Cloudflare Turnstile site key - replace with your actual key from Cloudflare dashboard
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAAeGZ8u1yOGGTmBN';

  useImperativeHandle(ref, () => ({
    reset: () => {
      turnstileRef.current?.reset?.();
    },
    execute: () => {
      turnstileRef.current?.execute?.();
    }
  }));

  if (!siteKey) {
    console.warn('Turnstile site key not configured');
    return null;
  }

  return (
    <div className="flex justify-center my-2">
      <Turnstile
        ref={turnstileRef}
        siteKey={siteKey}
        onSuccess={onVerify}
        onError={onError}
        onExpire={onExpire}
        options={{
          size: size === 'invisible' ? 'invisible' : size,
          theme: theme
        }}
      />
    </div>
  );
});

TurnstileComponent.displayName = 'TurnstileComponent';
