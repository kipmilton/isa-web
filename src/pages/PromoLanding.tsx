import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PromoCodeService } from '@/services/promoCodeService';
import SEOHead from '@/components/seo/SEOHead';
import { PAGE_SEO } from '@/utils/seo/seoConfig';
import './PromoLanding.css';

const APP_STORE_URL = 'https://apps.apple.com/us/app/myplug-shop-through-chat/id6762205728';
const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.myplugshopke.app';

type Variant = 'ticket' | 'launch';

export default function PromoLanding() {
  const { campaign } = useParams<{ campaign?: string }>();
  const navigate = useNavigate();
  const variant: Variant = campaign?.toLowerCase() === 'ticket' ? 'ticket' : 'launch';

  const [step, setStep] = useState<'welcome' | 'offer'>(variant === 'launch' ? 'offer' : 'welcome');
  const [promoCode, setPromoCode] = useState('MYPLUG5');
  const [discountPercent, setDiscountPercent] = useState(5);
  const [copied, setCopied] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOpen, setToastOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setToastOpen(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOpen(false), 3100);
  };

  useEffect(() => {
    setStep(variant === 'launch' ? 'offer' : 'welcome');
  }, [variant]);

  useEffect(() => {
    let active = true;
    PromoCodeService.getLaunchCampaignStatus(variant).then((status) => {
      if (!active) return;
      if (!status.active) {
        navigate('/shop', { replace: true });
        return;
      }
      setPromoCode(status.code);
      setDiscountPercent(status.discount_percent);
      PromoCodeService.rememberPromoCode(status.code);
    });
    return () => {
      active = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [variant, navigate]);

  const handleCopyCode = async () => {
    PromoCodeService.rememberPromoCode(promoCode);
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(promoCode);
        ok = true;
      }
    } catch { /* fallback below */ }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = promoCode;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    if (ok) {
      setCopied(true);
      notify(`Promo code ${promoCode} copied! Paste it at checkout.`);
      setTimeout(() => setCopied(false), 2200);
    } else {
      notify(`Use promo code ${promoCode} at checkout.`);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/promo/${variant}`;
    const shareData = variant === 'ticket'
      ? {
          title: 'You have to see this — MyPlug!',
          text: `Psst... I found MyPlug! Shop through chat, send gifts, or browse products — with ${discountPercent}% off every order using ${promoCode}.`,
          url: shareUrl,
        }
      : {
          title: 'MyPlug is live!',
          text: `MyPlug just launched! Shop through chat, send gifts or browse. Enjoy ${discountPercent}% off every order using ${promoCode}.`,
          url: shareUrl,
        };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareData.text} ${shareUrl}`);
      notify('Invite copied! Send it to a friend.');
    } catch {
      notify('Share this link with a friend: ' + shareUrl);
    }
  };

  const goTo = (destination: '/chat' | '/gift' | '/shop') => {
    PromoCodeService.rememberPromoCode(promoCode);
    navigate(destination);
  };

  const isTicket = variant === 'ticket';
  const promoSeo = PAGE_SEO.promo(promoCode, discountPercent);
  const promoSchema = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: `MyPlug ${discountPercent}% Off Shopping Voucher (${promoCode})`,
    description: promoSeo.description,
    url: `https://www.myplug.co.ke/promo/${variant}`,
    priceCurrency: 'KES',
    availability: 'https://schema.org/InStock',
    seller: {
      '@type': 'Organization',
      name: 'MyPlug',
      url: 'https://www.myplug.co.ke',
    },
  };

  return (
    <div className="mp-promo-root">
      <SEOHead
        title={promoSeo.title}
        description={promoSeo.description}
        keywords={promoSeo.keywords}
        url={`https://www.myplug.co.ke/promo/${variant}`}
        schema={promoSchema}
      />
      <div className="shell">
        <header className="topbar">
          <button
            type="button"
            className="brand"
            aria-label="MyPlug — back to start"
            onClick={() => (isTicket ? setStep('welcome') : navigate('/'))}
          >
            <img className="brand-logo-image" src="/favicon.png" alt="" aria-hidden="true" />
            <span className="brand-wordmark">
              <strong>MyPlug</strong>
              <small>Shop Through Chat...</small>
            </span>
          </button>
          <div className="top-right">
            <span className="dot" /> {isTicket ? 'you found us' : "we're live"}
          </div>
        </header>

        <main>
          {step === 'welcome' ? (
            <section className="screen welcome" aria-labelledby="welcome-title">
              <div className="stage">
                <div className="left">
                  <p className="micro">
                    {isTicket ? 'about that parking ticket' : 'a little update from us'}
                  </p>
                  {isTicket ? (
                    <h1 id="welcome-title" className="headline">
                      Psst<span>...</span>
                      <br />
                      gotcha<span>!</span>
                    </h1>
                  ) : (
                    <h1 id="welcome-title" className="headline">
                      We&rsquo;re
                      <br />
                      <span>live!</span>
                    </h1>
                  )}
                  <p className="description">
                    {isTicket ? (
                      <>
                        <strong>Relax. It&apos;s not a real fine.</strong>
                        <br />
                        We just wanted to get your attention. 👀
                      </>
                    ) : (
                      <>
                        <strong>MyPlug is officially open.</strong>
                        <br />
                        Been waiting for us? Or just found us? You&rsquo;re right on time.
                      </>
                    )}
                  </p>
                  <button
                    className="cta"
                    type="button"
                    onClick={() => {
                      setStep('offer');
                      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                    }}
                  >
                    {isTicket ? "Okay, what's the catch?" : 'See your launch gift'}
                    <span className="circle" aria-hidden="true">↗</span>
                  </button>
                  <p className="aside-foot">
                    {isTicket
                      ? "Plot twist: it's actually good news."
                      : 'A little thank-you for being here.'}
                  </p>
                </div>

                {isTicket ? (
                  <div className="ticket-area" aria-label="Illustration of a parking ticket stamped void">
                    <img className="doodle-star promo-cart-icon" src="/favicon.png" alt="" aria-hidden="true" />
                    <span className="doodle-loop" aria-hidden="true" />
                    <div className="ticket" aria-hidden="true">
                      <span className="ticket-tape" />
                      <div className="ticket-head">
                        <div className="ticket-top">
                          <span>NOT A REAL TICKET</span>
                          <span>MP / 001</span>
                        </div>
                        <div className="ticket-title">
                          PARKING
                          <br />
                          NOTICE<span style={{ color: 'var(--orange)' }}>.</span>
                        </div>
                        <div className="ticket-code">ISSUED: JUST FOR FUN</div>
                      </div>
                      <div className="ticket-body">
                        <div className="ticket-row">
                          <label>Offence</label>
                          <b>Looking too good</b>
                        </div>
                        <div className="ticket-row">
                          <label>Penalty</label>
                          <b>Absolutely nothing</b>
                        </div>
                        <span className="ticket-void">VOID!</span>
                        <div className="ticket-end">This notice is a promotional prank</div>
                      </div>
                      <div className="ticket-tab">zero fines. big vibes.</div>
                    </div>
                  </div>
                ) : (
                  <div className="launch-area" aria-label="MyPlug community launch illustration">
                    <div className="launch-halo" aria-hidden="true" />
                    <div className="launch-graphic" aria-hidden="true">
                      <div className="launch-graphic-top">
                        <span className="launch-live">
                          <span className="live-dot" /> WE ARE OPEN
                        </span>
                        <span className="launch-asterisk">
                          <img src="/favicon.png" alt="" />
                        </span>
                      </div>
                      <div className="launch-statement">
                        The new way of
                        <br />
                        shopping is <em>here.</em>
                      </div>
                      <div className="launch-chat-stack">
                        <div className="launch-bubble launch-bubble-first">
                          <span className="launch-bubble-dot" /> Looking for something?
                        </div>
                        <div className="launch-bubble launch-bubble-second">
                          Just chat with us <span aria-hidden="true">↗</span>
                        </div>
                      </div>
                      <div className="launch-bottom">
                        <span>THE NEW WAY TO SHOP</span>
                        <span>MYPLUG / 001</span>
                      </div>
                    </div>
                    <img className="launch-star-one promo-cart-icon" src="/favicon.png" alt="" aria-hidden="true" />
                    <img className="launch-star-two promo-cart-icon" src="/favicon.png" alt="" aria-hidden="true" />
                  </div>
                )}
              </div>
            </section>
          ) : (
            <section className="screen" aria-labelledby="offer-title">
              <div className="reveal">
                <div className="reveal-header">
                  <button className="back" type="button" onClick={() => (isTicket ? setStep('welcome') : navigate('/'))}>
                    ← Back
                  </button>
                  <div className="perk">
                    <i /> {isTicket ? 'We just launched MyPlug!' : 'A gift for our community'}
                  </div>
                </div>

                <div className="offer-hero">
                  <div className="offer-copy">
                    <p className="offer-eyebrow">
                      {isTicket ? 'meet myplug. your shopping plug.' : 'our launch gift to you'}
                    </p>
                    <h2 id="offer-title" className="offer-title">
                      {discountPercent}% OFF.
                    </h2>
                    <p className="offer-line">
                      {isTicket
                        ? 'Every order. Just for finding us.'
                        : 'Every order during our launch.'}
                    </p>
                  </div>
                  <div className="offer-art" aria-hidden="true">
                    <span className="percent-mark">%</span>
                    <span className="offer-spark">
                      <img src="/favicon.png" alt="" />
                    </span>
                  </div>
                </div>

                <div className="delivery-note" aria-label="Doorstep delivery information">
                  <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h11v11H3z" />
                    <path d="M14 10h4l3 3v4h-7z" />
                    <circle cx="7.5" cy="18" r="2" />
                    <circle cx="17.5" cy="18" r="2" />
                  </svg>
                  <span>
                    Place your order. We&rsquo;ll deliver to your doorstep within <strong>24 hours.</strong>
                  </span>
                </div>

                <div className="choice-heading">
                  <div className="section-header-inline">
                    <h2>Pick your vibe ↓</h2>
                    <div className="inline-promo">
                      <span className="inline-promo-label">Use promo</span>
                      <span className="inline-promo-code">{promoCode}</span>
                      <button
                        className="inline-promo-copy"
                        type="button"
                        onClick={handleCopyCode}
                      >
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>

                <nav className="paths" aria-label="Explore MyPlug">
                  <button type="button" className="path" onClick={() => goTo('/chat')}>
                    <span className="path-top">
                      <span className="path-icon">
                        <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
                          <rect x="3" y="4" width="23" height="19" rx="8" fill="currentColor" opacity=".13" />
                          <path d="M7 24.5 9 21" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                          <path d="M9 10.5c0-3 2.5-5.5 5.5-5.5h7c3 0 5.5 2.5 5.5 5.5v6c0 3-2.5 5.5-5.5 5.5h-8l-5.5 4v-9.5" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
                          <circle cx="14.3" cy="13.5" r="1.2" fill="currentColor" />
                          <circle cx="18.2" cy="13.5" r="1.2" fill="currentColor" />
                          <circle cx="22.1" cy="13.5" r="1.2" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="path-arrow">↗</span>
                    </span>
                    <span className="path-name">Shop through chat</span>
                  </button>

                  <button type="button" className="path" onClick={() => goTo('/gift')}>
                    <span className="path-top">
                      <span className="path-icon">
                        <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
                          <rect x="5" y="14" width="22" height="14" rx="3" fill="currentColor" opacity=".13" />
                          <path d="M7 14v11.5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V14M5 10.5h22v5H5zM16 10.5v17" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M16 10.5c-5.5 0-8.5-1.6-8.5-4.7 0-2 1.4-3.2 3.3-3.2 2.9 0 4.4 4.4 5.2 7.9ZM16 10.5c5.5 0 8.5-1.6 8.5-4.7 0-2-1.4-3.2-3.3-3.2-2.9 0-4.4 4.4-5.2 7.9Z" stroke="currentColor" strokeWidth="2.05" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="path-arrow">↗</span>
                    </span>
                    <span className="path-name">Gift someone</span>
                  </button>

                  <button type="button" className="path" onClick={() => goTo('/shop')}>
                    <span className="path-top">
                      <span className="path-icon">
                        <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
                          <rect x="4.5" y="11" width="23" height="17" rx="4" fill="currentColor" opacity=".13" />
                          <path d="M8 11h16l2 16H6l2-16Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
                          <path d="M12 12V9a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                          <path d="M12.5 20c1.1 1.5 2.3 2.2 3.5 2.2s2.4-.7 3.5-2.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="path-arrow">↗</span>
                    </span>
                    <span className="path-name">Browse our products</span>
                  </button>
                </nav>

                <section className="share-strip" aria-label="Tell a friend about MyPlug">
                  <div className="share-copy">
                    <span className="share-emoji" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M8 12.5a4.5 4.5 0 1 1 8.5 2" />
                        <path d="M4.5 20c0-3.2 2.4-5.3 5.6-5.3h1.7" />
                        <path d="m16 19 2 2 4-5" />
                        <circle cx="9" cy="8" r="4" />
                      </svg>
                    </span>
                    <span>
                      <strong>Good things are shared.</strong>
                      <small>Know someone who&apos;d love MyPlug?</small>
                    </span>
                  </div>
                  <button className="share-action" type="button" onClick={handleShare} aria-label="Tell a friend about MyPlug">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 15V3m0 0L8 7m4-4 4 4" />
                      <path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
                    </svg>
                    Tell a friend
                  </button>
                </section>

                <div className="appbar">
                  <div className="appbar-copy">
                    <h3>Get MyPlug on your phone.</h3>
                    <p>Just 16 MB to download.</p>
                  </div>
                  <div className="app-links">
                    <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Download MyPlug on the App Store">
                      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                        <path d="M17.05 12.54c.02 2.04 1.79 2.73 1.81 2.74-.02.06-.28.98-.94 1.93-.57.82-1.16 1.64-2.09 1.66-.91.02-1.21-.54-2.26-.54-1.06 0-1.39.52-2.25.56-.9.03-1.59-.9-2.16-1.72-1.18-1.7-2.08-4.82-.87-6.92a3.36 3.36 0 0 1 2.83-1.73c.88-.02 1.71.6 2.25.6.53 0 1.53-.75 2.58-.64a3.22 3.22 0 0 1 2.48 1.35 3.31 3.31 0 0 0-1.38 2.71ZM15.3 7.4a3.27 3.27 0 0 0 .75-2.39 3.35 3.35 0 0 0-2.17 1.14 3.13 3.13 0 0 0-.77 2.31 2.8 2.8 0 0 0 2.19-1.06Z" />
                      </svg>
                      <span><small>Download on the</small>App Store</span>
                    </a>
                    <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" aria-label="Get MyPlug on Google Play">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3.7 2.8 13.7 12 3.7 21.2a1.7 1.7 0 0 1-.5-1.2V4c0-.5.2-.9.5-1.2Z" fill="#00D1FF" />
                        <path d="m13.7 12 3.1-3 4.3 2.3a.8.8 0 0 1 0 1.4L16.8 15l-3.1-3Z" fill="#FFD13D" />
                        <path d="M3.7 2.8 16.8 9l-3.1 3-10-9.2Z" fill="#4CDB8A" />
                        <path d="m3.7 21.2 10-9.2 3.1 3-13.1 6.2Z" fill="#FF647D" />
                      </svg>
                      <span><small>GET IT ON</small>Google Play</span>
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      <div className={`promo-toast${toastOpen ? ' show' : ''}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
