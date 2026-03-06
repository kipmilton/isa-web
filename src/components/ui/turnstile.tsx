import { Turnstile } from '@marsidev/react-turnstile';
import { forwardRef, useImperativeHandle, useRef, useEffect } from 'react';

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

  // Cloudflare Turnstile site key (must be provided in VITE_TURNSTILE_SITE_KEY)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // detect common mistakes: people accidentally put a reCAPTCHA key here
  // (they start with "6L" or "6Le" etc).  Cloudflare Turnstile keys
  // have a very different format, so warn loudly and call the error
  // handler so upstream logic can stop.
  useEffect(() => {
    if (siteKey && siteKey.startsWith('6L')) {
      console.error(
        'TurnstileComponent: detected a reCAPTCHA key in VITE_TURNSTILE_SITE_KEY.\n' +
        'Please obtain a Cloudflare Turnstile site key and update your env file.'
      );
      if (onError) onError();
    }
  }, [siteKey, onError]);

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
