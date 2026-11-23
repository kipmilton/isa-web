import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X, Sparkles, Truck, MessageCircle, ExternalLink } from "lucide-react";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app";
const APP_STORE_URL = "https://apps.apple.com/us/app/myplug-shop-through-chat/id6762205728";
const ANDROID_PACKAGE_ID = "com.myplugshopke.app";

const DISMISS_STORAGE_KEY = "myplug_mobile_app_prompt_dismissed_at";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const EXCLUDED_PATH_PREFIXES = [
  "/auth",
  "/signup",
  "/verify-email",
  "/email-verification",
  "/reset-password",
  "/verify-reset",
  "/set-new-password",
  "/payment-success",
  "/payment-failed",
  "/admin",
  "/vendor",
  "/delivery",
];

type MobilePlatform = "ios" | "android" | null;

function detectMobilePlatform(): MobilePlatform {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;

  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isIOS) return "ios";
  if (isAndroid) return "android";
  return null;
}

function isRunningInsideInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const iosStandalone = (window.navigator as any)?.standalone === true;
  const capacitorApp = Boolean((window as any)?.Capacitor?.isNativePlatform?.());
  const androidAppReferrer = document.referrer?.startsWith("android-app://");
  return Boolean(standaloneMedia || iosStandalone || capacitorApp || androidAppReferrer);
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export default function MobileAppPrompt() {
  const location = useLocation();
  const [platform, setPlatform] = useState<MobilePlatform>(null);
  const [visible, setVisible] = useState(false);

  const isExcludedRoute = EXCLUDED_PATH_PREFIXES.some((prefix) =>
    location.pathname.toLowerCase().startsWith(prefix)
  );

  useEffect(() => {
    if (isExcludedRoute) {
      setVisible(false);
      return;
    }

    const detected = detectMobilePlatform();
    if (!detected || isRunningInsideInstalledApp() || wasRecentlyDismissed()) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const checkAndShow = async () => {
      // On Android Chrome, suppress prompt if the verified Play Store app is already installed
      try {
        const getInstalledRelatedApps = (navigator as any)?.getInstalledRelatedApps;
        if (typeof getInstalledRelatedApps === "function") {
          const relatedApps = await getInstalledRelatedApps.call(navigator);
          if (
            Array.isArray(relatedApps) &&
            relatedApps.some(
              (app: any) =>
                app?.id === ANDROID_PACKAGE_ID ||
                String(app?.url || "").includes(ANDROID_PACKAGE_ID)
            )
          ) {
            return;
          }
        }
      } catch {
        // Ignore if browser blocks or doesn't support getInstalledRelatedApps
      }

      if (cancelled) return;
      setPlatform(detected);
      timer = setTimeout(() => {
        if (!cancelled) setVisible(true);
      }, 2500);
    };

    void checkAndShow();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isExcludedRoute]);

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in private browsing modes
    }
  };

  if (!visible || !platform) return null;

  const storeUrl = platform === "ios" ? APP_STORE_URL : PLAY_STORE_URL;
  const storeLabel = platform === "ios" ? "Get it on the App Store" : "Get it on Google Play";
  const platformBadge = platform === "ios" ? "iOS App" : "Android App";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="myplug-app-prompt-title"
    >
      {/* Soft backdrop */}
      <button
        type="button"
        aria-label="Dismiss app prompt"
        onClick={handleDismiss}
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-200"
      />

      {/* Slide-up bottom sheet */}
      <div className="relative z-10 w-full max-w-md rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 shadow-2xl px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-8 fade-in duration-300">
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />

        {/* Close button */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header with App Icon */}
        <div className="flex items-center gap-3.5 pr-7">
          <div className="relative shrink-0">
            <div className="h-14 w-14 rounded-2xl overflow-hidden shadow-md ring-2 ring-orange-500/20 bg-orange-500 flex items-center justify-center">
              <img
                src="/myplug-icon.png"
                alt="MyPlug App"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow-sm">
              Free
            </span>
          </div>

          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <Sparkles className="h-2.5 w-2.5" />
              {platformBadge}
            </span>
            <h2
              id="myplug-app-prompt-title"
              className="mt-1 text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug"
            >
              MyPlug is better on our mobile app
            </h2>
          </div>
        </div>

        {/* Description */}
        <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Get a faster, smoother experience when you shop through chat, track your deliveries live, and unlock exclusive deals.
        </p>

        {/* Compact feature highlights */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <MessageCircle className="h-3.5 w-3.5 text-orange-500 shrink-0" />
            <span>Faster Chat Orders</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <Truck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>Live Delivery Updates</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-col gap-2">
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleDismiss}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6A00] to-[#FF8533] px-4 py-3 text-sm font-bold text-white shadow-md shadow-orange-500/25 active:scale-[0.99] transition-all"
          >
            <span>{storeLabel}</span>
            <ExternalLink className="h-4 w-4 opacity-90" />
          </a>

          <button
            type="button"
            onClick={handleDismiss}
            className="w-full rounded-2xl py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/70 transition-colors"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
