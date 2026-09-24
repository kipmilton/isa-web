import React, { useState } from "react";
import {
  ShoppingCart,
  MessageCircle,
  Gift,
  Grid2X2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Truck,
  Heart,
  MoreHorizontal,
  Send,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface HeroSectionProps {
  onShopThroughChat?: () => void;
  onGiftSomeone?: () => void;
  onBrowseProducts?: () => void;
}

const demoProducts = [
  {
    name: "Floral Midi Dress",
    price: "KSh 3,499",
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=250&q=75",
    fallback: "/placeholder.svg",
  },
  {
    name: "Trendy Handbag",
    price: "KSh 2,999",
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=250&q=75",
    fallback: "/placeholder.svg",
  },
  {
    name: "Classic Sneakers",
    price: "KSh 4,200",
    image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=250&q=75",
    fallback: "/placeholder.svg",
  },
];

export default function HeroSection({
  onShopThroughChat,
  onGiftSomeone,
  onBrowseProducts,
}: HeroSectionProps) {
  const navigate = useNavigate();
  const [chatInput, setChatInput] = useState("");
  const [isFadingOut, setIsFadingOut] = useState(false);

  const triggerAuthTransition = (promptText?: string) => {
    if (isFadingOut) return;
    setIsFadingOut(true);
    setTimeout(() => {
      const target = promptText
        ? `/auth?prompt=${encodeURIComponent(promptText)}`
        : "/auth";
      navigate(target);
    }, 320);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setChatInput(val);
    if (val.trim().length > 0) {
      triggerAuthTransition(val.trim());
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerAuthTransition(chatInput.trim());
  };

  const handleShopAction = () => {
    if (onShopThroughChat) onShopThroughChat();
    else navigate("/chat");
  };

  const handleGiftAction = () => {
    if (onGiftSomeone) onGiftSomeone();
    else navigate("/gift");
  };

  const handleBrowseAction = () => {
    if (onBrowseProducts) onBrowseProducts();
    else navigate("/shop");
  };

  const handleProductClick = (productName: string) => {
    navigate(`/shop?q=${encodeURIComponent(productName)}`);
  };

  return (
    <section
      className={`relative overflow-x-clip bg-[#fffaf3] py-4 sm:py-6 lg:py-5 flex items-center min-h-[calc(100vh-68px)] transition-all duration-300 ease-out ${
        isFadingOut ? "opacity-0 scale-[0.985] pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {/* Decorative subtle warm glow backgrounds */}
      <div
        className="pointer-events-none absolute -left-20 top-6 h-[300px] w-[300px] rounded-full bg-[#fff0d0] opacity-70 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[4%] top-4 h-[350px] w-[350px] rounded-full bg-[#ffedd5] opacity-65 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-[1780px] w-full px-4 sm:px-8 lg:px-12 2xl:px-16">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_1.16fr] xl:grid-cols-[1.1fr_1.2fr] 2xl:grid-cols-[1.15fr_1.25fr] lg:gap-8 xl:gap-12 2xl:gap-16">
          
          {/* ========================================= */}
          {/* LEFT COLUMN: Hero Copy & All 3 Buttons     */}
          {/* ========================================= */}
          <div className="max-w-[580px] 2xl:max-w-[660px]">
            {/* Main Headline */}
            <h1 className="text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-[42px] xl:text-[50px] 2xl:text-[56px] lg:leading-[1.1]">
              Tell us what you need.
              <span className="mt-0.5 block font-extrabold text-[#ff7600]">
                We'll help you find it.
              </span>
            </h1>

            {/* Description */}
            <p className="mt-2.5 max-w-[480px] 2xl:max-w-[560px] text-sm leading-relaxed text-[#64748b] sm:text-[15px] 2xl:text-base sm:leading-6">
              Discover fashion, lifestyle and everyday essentials matched to your
              needs, budget and style — through a simple conversation.
            </p>

            {/* 3 Action Buttons (Compact height to fit without scrolling) */}
            <div className="mt-4 sm:mt-5 flex max-w-[390px] 2xl:max-w-[440px] flex-col gap-2.5">
              {/* Primary: Shop Through Chat */}
              <button
                onClick={handleShopAction}
                className="group flex h-[46px] sm:h-[50px] w-full items-center justify-between rounded-full bg-[#ff7600] px-6 text-sm sm:text-base font-bold text-white shadow-[0_6px_16px_rgba(255,118,0,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#ed6800] hover:shadow-[0_8px_22px_rgba(255,118,0,0.3)] active:translate-y-0"
              >
                <span className="flex items-center gap-2.5">
                  <MessageCircle size={19} className="transition-transform group-hover:scale-110" />
                  Shop Through Chat
                </span>
                <ArrowRight
                  size={18}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </button>

              {/* Secondary: Gift Someone */}
              <button
                onClick={handleGiftAction}
                className="group flex h-[46px] sm:h-[50px] w-full items-center justify-between rounded-full border-2 border-[#ff7600] bg-white px-6 text-sm sm:text-base font-bold text-[#ff7600] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-orange-50 active:translate-y-0"
              >
                <span className="flex items-center gap-2.5">
                  <Gift size={19} className="transition-transform group-hover:scale-110" />
                  Gift Someone
                </span>
                <ArrowRight
                  size={18}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </button>

              {/* Tertiary: Browse Products */}
              <button
                onClick={handleBrowseAction}
                className="group flex h-[46px] sm:h-[50px] w-full items-center justify-between rounded-full border border-gray-200 bg-[#f8fafc] px-6 text-sm sm:text-base font-semibold text-[#24324a] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-300 hover:bg-white active:translate-y-0"
              >
                <span className="flex items-center gap-2.5">
                  <Grid2X2 size={18} className="text-[#64748b] transition-transform group-hover:scale-110" />
                  Browse Products
                </span>
                <ArrowRight
                  size={18}
                  className="text-[#64748b] transition-transform duration-200 group-hover:translate-x-1"
                />
              </button>
            </div>

            {/* 4 Benefits Row */}
            <div className="mt-5 grid max-w-[520px] grid-cols-2 gap-y-2.5 sm:grid-cols-4 sm:gap-1.5">
              <BenefitItem
                icon={<Sparkles size={17} className="fill-[#ffae00]" />}
                title="Personalized"
                subtitle="recommendations"
              />
              <BenefitItem
                icon={<ShieldCheck size={17} />}
                title="Secure &"
                subtitle="trusted"
              />
              <BenefitItem
                icon={<Truck size={17} />}
                title="Kenyan-friendly"
                subtitle="shopping"
              />
              <BenefitItem
                icon={<Heart size={17} />}
                title="Save time"
                subtitle=""
              />
            </div>

            {/* Origin & Trust Statement */}
            <div className="mt-4 flex items-center gap-2 text-xs sm:text-sm font-medium text-[#64748b]">
              <span className="text-lg leading-none">🇰🇪</span>
              <span>Developed in Kenya · Built for African shoppers</span>
            </div>
          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: Chat Mockup & 4 Photo Cards on Far Right   */}
          {/* ======================================================== */}
          <div className="flex items-center justify-center lg:justify-end gap-2.5 sm:gap-3.5 xl:gap-5">
            
            {/* 1. CHAT WINDOW MOCKUP */}
            <div className="w-full max-w-[310px] sm:max-w-[340px] xl:max-w-[365px] shrink-0 overflow-hidden rounded-[22px] border border-gray-200/90 bg-white shadow-[0_16px_45px_-12px_rgba(30,41,59,0.11)]">
              {/* Chat Header */}
              <div className="flex items-center justify-between border-b border-gray-100 bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fff2c8] shadow-inner">
                    <ShoppingCart size={16} className="text-[#ffb000]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xs sm:text-sm font-bold text-[#172033]">
                      My<span className="text-[#ffb000]">Plug</span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-gray-500">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
                      </span>
                      Online
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Chat options"
                  onClick={handleShopAction}
                  className="rounded-full p-1 text-gray-400 hover:bg-gray-50 hover:text-gray-600"
                >
                  <MoreHorizontal size={17} />
                </button>
              </div>

              {/* Chat Message Stream */}
              <div className="space-y-2.5 bg-[#fffdfa] px-3.5 py-3">
                {/* 1. Sophia message (No avatar photo - ONLY name label) */}
                <div className="flex flex-col items-end">
                  <div className="mb-0.5 text-[10px] sm:text-[11px] font-semibold text-[#8a6110] pr-1">
                    Sophia
                  </div>
                  <div className="max-w-[88%] rounded-2xl rounded-tr-xs bg-[#f0edfa] px-3 py-2 text-[11px] sm:text-xs leading-relaxed text-[#2c3345] shadow-2xs">
                    I'm looking for stylish fashion for myself.
                  </div>
                  <div className="mt-0.5 text-[9px] text-gray-400 pr-1">
                    10:24 AM
                  </div>
                </div>

                {/* 2. MyPlug message */}
                <div className="flex items-start gap-1.5 justify-start">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fff0c9] shadow-2xs">
                    <ShoppingCart size={10} className="text-[#ffae00]" />
                  </div>
                  <div className="max-w-[88%] text-left">
                    <div className="mb-0.5 text-[10px] sm:text-[11px] font-semibold text-[#64748b]">
                      MyPlug
                    </div>
                    <div className="rounded-2xl rounded-tl-xs bg-[#f1f5f9] px-3 py-2 text-[11px] sm:text-xs leading-relaxed text-[#334155]">
                      Great! I've got you, Sophia. 😊 What's your style vibe? Casual, chic, sporty, or something else?
                    </div>
                    <div className="mt-0.5 text-[9px] text-gray-400">
                      10:25 AM
                    </div>
                  </div>
                </div>

                {/* 3. Sophia message (No avatar photo - ONLY name label) */}
                <div className="flex flex-col items-end">
                  <div className="mb-0.5 text-[10px] sm:text-[11px] font-semibold text-[#8a6110] pr-1">
                    Sophia
                  </div>
                  <div className="max-w-[88%] rounded-2xl rounded-tr-xs bg-[#f0edfa] px-3 py-2 text-[11px] sm:text-xs leading-relaxed text-[#2c3345] shadow-2xs">
                    Chic & casual. I love dresses, tops and nice accessories.
                  </div>
                  <div className="mt-0.5 text-[9px] text-gray-400 pr-1">
                    10:26 AM
                  </div>
                </div>

                {/* 4. MyPlug message */}
                <div className="flex items-start gap-1.5 justify-start">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fff0c9] shadow-2xs">
                    <ShoppingCart size={10} className="text-[#ffae00]" />
                  </div>
                  <div className="max-w-[88%] text-left">
                    <div className="mb-0.5 text-[10px] sm:text-[11px] font-semibold text-[#64748b]">
                      MyPlug
                    </div>
                    <div className="rounded-2xl rounded-tl-xs bg-[#f1f5f9] px-3 py-2 text-[11px] sm:text-xs leading-relaxed text-[#334155]">
                      Perfect! Here are some options that match your style ✨
                    </div>
                    <div className="mt-0.5 text-[9px] text-gray-400">
                      10:26 AM
                    </div>
                  </div>
                </div>

                {/* 5. 3 Product Cards in a Row */}
                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  {demoProducts.map((product) => (
                    <HeroProductCard
                      key={product.name}
                      product={product}
                      onClick={() => handleProductClick(product.name)}
                    />
                  ))}
                </div>
              </div>

              {/* Chat Input Bar (Transitions to login when typed into) */}
              <form
                onSubmit={handleChatSubmit}
                className="border-t border-gray-100 bg-white p-2.5"
              >
                <div className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 shadow-2xs focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={handleInputChange}
                    placeholder="Type a message..."
                    className="min-w-0 flex-1 bg-transparent py-0.5 text-xs text-[#1e293b] outline-none placeholder:text-gray-400"
                  />
                  <button
                    type="submit"
                    aria-label="Send message to MyPlug"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ff7600] text-white shadow-2xs transition-transform duration-150 hover:scale-105 hover:bg-[#ed6800] active:scale-95"
                  >
                    <Send size={12} className="-ml-0.5" />
                  </button>
                </div>
              </form>
            </div>

            {/* 2. THE 4 FEATURED POLAROID CARDS (FAR RIGHT CLUSTER) */}
            <div className="hidden sm:flex flex-col items-center justify-center w-[135px] md:w-[155px] xl:w-[175px] shrink-0 space-y-1.5 relative">
              
              {/* Doodles: Top yellow rays & heart */}
              <div className="w-full flex justify-between items-center px-1">
                <svg className="w-5 h-5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="12" y1="2" x2="12" y2="6"></line>
                  <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                  <line x1="2" y1="12" x2="6" y2="12"></line>
                </svg>
                <svg className="w-5 h-5 text-amber-400 fill-amber-400" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </div>

              {/* Photo 1 (Top): African Fashion Model */}
              <div className="w-[92%] mr-auto h-[105px] sm:h-[115px] xl:h-[130px] overflow-hidden rounded-xl border-[4px] border-white bg-white shadow-md -rotate-6 transition-transform hover:scale-105 duration-200">
                <img
                  src="https://images.unsplash.com/photo-1589156280159-27698a70f29e?auto=format&fit=crop&w=300&q=75"
                  alt="African fashion model"
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover object-[center_30%]"
                />
              </div>

              {/* Photo 2 (Middle Right): Handbag */}
              <div className="w-[85%] ml-auto h-[70px] sm:h-[78px] xl:h-[88px] overflow-hidden rounded-xl border-[4px] border-white bg-white shadow-md rotate-6 transition-transform hover:scale-105 duration-200 -mt-1.5">
                <img
                  src="https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=250&q=75"
                  alt="Handbag"
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Photo 3 (Lower Left): White Sneakers */}
              <div className="w-[85%] mr-auto h-[65px] sm:h-[72px] xl:h-[80px] overflow-hidden rounded-xl border-[4px] border-white bg-white shadow-md -rotate-4 transition-transform hover:scale-105 duration-200 -mt-1.5">
                <img
                  src="https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=250&q=75"
                  alt="Sneakers"
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Photo 4 (Bottom Right): Sunglasses */}
              <div className="w-[80%] ml-auto h-[55px] sm:h-[62px] xl:h-[70px] overflow-hidden rounded-xl border-[4px] border-white bg-white shadow-md rotate-6 transition-transform hover:scale-105 duration-200 -mt-1.5">
                <img
                  src="https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=250&q=75"
                  alt="Sunglasses"
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Handwritten Tagline & Doodles underneath */}
              <div className="w-full text-right pt-1 rotate-[-2deg]">
                {/* Yellow accent ticks */}
                <div className="flex justify-end gap-1 pr-1 mb-0.5 text-amber-500">
                  <span className="inline-block w-2.5 h-0.5 bg-amber-500 rounded-full rotate-45"></span>
                  <span className="inline-block w-2.5 h-0.5 bg-amber-500 rounded-full -rotate-45"></span>
                </div>
                <div className="font-['Caveat',cursive] text-lg sm:text-xl font-bold tracking-wide text-[#24324a] leading-tight">
                  Your style.
                </div>
                <div className="font-['Caveat',cursive] text-lg sm:text-xl font-bold tracking-wide text-[#24324a] leading-tight">
                  Our priority.
                </div>
                <div className="ml-auto flex justify-end mt-0.5">
                  <svg
                    className="h-2.5 w-24 text-[#ffb000]"
                    viewBox="0 0 120 12"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M3 8.5C35 2.5 85 2 117 9"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

            </div>

          </div>

        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------- */
/* BENEFIT ITEM COMPONENT                               */
/* ---------------------------------------------------- */
function BenefitItem({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-1.5">
      <div className="mt-0.5 shrink-0 text-[#ffae00]">{icon}</div>
      <div className="text-[11px] leading-3.5 sm:text-xs sm:leading-4">
        <div className="font-bold text-[#334155]">{title}</div>
        {subtitle && <div className="text-gray-500">{subtitle}</div>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------- */
/* HERO PRODUCT CARD                                    */
/* ---------------------------------------------------- */
function HeroProductCard({
  product,
  onClick,
}: {
  product: { name: string; price: string; image: string; fallback: string };
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="group cursor-pointer overflow-hidden rounded-lg border border-gray-200/80 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-xs"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-gray-50">
        <img
          src={product.image}
          alt={product.name}
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.src = product.fallback;
          }}
        />
        <button
          type="button"
          aria-label={`Buy ${product.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#ff7600] shadow-2xs transition hover:scale-110 hover:bg-orange-500 hover:text-white"
        >
          <ShoppingCart size={10} />
        </button>
      </div>

      <div className="p-1.5">
        <div className="truncate text-[10px] font-medium text-[#334155]">
          {product.name}
        </div>
        <div className="mt-0.5 text-[11px] font-extrabold text-[#172033]">
          {product.price}
        </div>
      </div>
    </div>
  );
}
