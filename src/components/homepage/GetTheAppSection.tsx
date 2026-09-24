import React from "react";

// MyPlug — "Get the app" homepage section
// Clean brand typography, handwritten "What MyPlug does for you" sticky note SVG,
// fresh groceries shopping bags, branded delivery rider card, and interactive phone mockup.

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";
const NAVY = "#12294B";
const INK = "#1F1B16";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app&pli=1";
const APP_STORE_URL = "https://apps.apple.com/us/app/myplug-shop-through-chat/id6762205728";

export default function GetTheAppSection() {
  return (
    <section className="relative w-full overflow-hidden bg-white py-16 sm:py-24 border-y border-slate-100">
      <div className="relative mx-auto max-w-[1780px] w-full px-4 sm:px-8 lg:px-12 2xl:px-16 grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16 xl:gap-20">
        {/* Copy (Left side) */}
        <div className="text-left z-10">
          <span
            className="inline-block rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm"
            style={{ backgroundColor: ORANGE }}
          >
            Now on iOS &amp; Android
          </span>

          <h2 className="mt-5 text-3xl font-extrabold leading-tight text-[#1F1B16] sm:text-4xl lg:text-5xl">
            The app that shops
            <br />
            the leading brands just for you.
          </h2>

          <p className="mt-5 max-w-md text-base sm:text-lg leading-relaxed text-[#6B645C]">
            Ask MyPlug to find personalised items, gift friends, browse
            thousands of leading African brands, and pay with M-Pesa,
            bank or card — all without leaving the app.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download on the App Store"
              className="flex items-center gap-3 rounded-xl px-5 py-3 text-white shadow-md transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              style={{ backgroundColor: INK }}
            >
              <AppleMark className="h-6 w-6" />
              <span className="text-left leading-tight">
                <span className="block text-[10px] uppercase tracking-wide text-white/70">
                  Download on the
                </span>
                <span className="block text-base font-semibold">App Store</span>
              </span>
            </a>

            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Get it on Google Play"
              className="flex items-center gap-3 rounded-xl px-5 py-3 text-white shadow-md transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              style={{ backgroundColor: INK }}
            >
              <PlayMark className="h-6 w-6" />
              <span className="text-left leading-tight">
                <span className="block text-[10px] uppercase tracking-wide text-white/70">
                  Get it on
                </span>
                <span className="block text-base font-semibold">Google Play</span>
              </span>
            </a>
          </div>
        </div>

        {/* Visual Showcase (Right side) — Phone mockup with rich elements behind it */}
        <div className="relative z-10 flex justify-center lg:justify-end items-center">
          
          {/* BACKGROUND ELEMENT 1: Handwritten "What MyPlug does for you" Sticky Note SVG (Top-Left behind phone) */}
          <div className="absolute -top-12 -left-6 sm:-left-2 lg:-left-20 w-64 sm:w-80 lg:w-[360px] z-0 pointer-events-none transform -rotate-6 transition-transform duration-500 hover:rotate-0">
            <StickyNoteSVG className="w-full h-auto drop-shadow-xl" />
          </div>


          {/* BACKGROUND ELEMENT 3: MyPlug Motorcycle Delivery Rider Card (Middle-Left behind phone) */}
          <div className="absolute bottom-10 -left-6 sm:-left-2 lg:-left-16 w-44 sm:w-56 rounded-2xl overflow-hidden shadow-xl border border-orange-100 bg-white transform -rotate-3 z-0 pointer-events-none transition-transform duration-500 hover:rotate-0">
            <div className="relative h-28 sm:h-36 overflow-hidden">
              <img 
                src="/myplug-delivery-rider.png" 
                alt="MyPlug Delivery Rider on Motorcycle" 
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <span className="absolute bottom-2 left-2 right-2 text-[10px] sm:text-xs font-bold text-white flex items-center justify-center text-center">
                Same Day Doorstep Delivery
              </span>
            </div>
          </div>

          {/* FOREGROUND: Phone mockup — mirrors the actual app homepage flow */}
          <div className="relative z-10 h-[560px] w-[280px] rounded-[2.5rem] border-[6px] border-[#1F1B16] bg-[#1F1B16] shadow-2xl transition-transform duration-500 hover:scale-[1.01]">
            <div className="mx-auto h-5 w-24 rounded-b-2xl bg-black" />
            <div className="flex h-[calc(100%-1.25rem)] flex-col overflow-y-auto overflow-x-hidden rounded-b-[2rem] bg-white text-left select-none scrollbar-none">
              {/* top bar */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-50">
                <div className="flex items-center gap-1.5">
                  <img src="/isa-uploads/ea738f8c-13db-4727-a9cd-4e4770a84d3b.png" alt="MyPlug" className="h-5 w-5 object-contain" />
                  <span className="text-sm font-bold text-[#1F1B16]">MyPlug</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-4 w-4 rounded-full" style={{ backgroundColor: NAVY, opacity: 0.8 }} />
                  <span className="h-4 w-4 rounded-full" style={{ backgroundColor: ORANGE, opacity: 0.8 }} />
                </div>
              </div>

              {/* category chips */}
              <div className="px-4 pt-3">
                <p className="text-[11px] font-semibold text-[#1F1B16]">Shop by category</p>
                <div className="mt-2 flex gap-2 overflow-hidden">
                  {["Electronics", "Fashion", "Groceries", "Home"].map((c, i) => (
                    <span
                      key={c}
                      className="whitespace-nowrap rounded-full px-2.5 py-1 text-[9px] font-medium transition-colors"
                      style={{
                        backgroundColor: i === 0 ? ORANGE : "#F7F5F2",
                        color: i === 0 ? "#fff" : "#6B645C",
                      }}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* product tiles with overlay actions */}
              <div className="mt-3 grid grid-cols-2 gap-2 px-4">
                <div className="relative h-32 overflow-hidden rounded-lg border border-orange-100" style={{ backgroundColor: "#FFEFE2" }}>
                  <img 
                    src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=300&q=80" 
                    alt="Watch" 
                    className="w-full h-full object-cover opacity-80"
                  />
                  <span
                    className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-1 py-1.5 text-[9px] font-semibold text-white backdrop-blur-sm"
                    style={{ backgroundColor: ORANGE }}
                  >
                    🎁 Gift someone
                  </span>
                </div>
                <div className="relative h-32 overflow-hidden rounded-lg border border-purple-100" style={{ backgroundColor: "#EDEBF7" }}>
                  <img 
                    src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=300&q=80" 
                    alt="Sneaker" 
                    className="w-full h-full object-cover opacity-80"
                  />
                  <span className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-1 bg-white/95 backdrop-blur-sm py-1.5 text-[9px] font-semibold text-[#1F1B16]">
                    ⌂ Proceed to app
                  </span>
                </div>
              </div>

              {/* Chat shopping assistant card */}
              <div className="mx-4 mt-4 mb-4 rounded-xl border border-[#EFE7DD] bg-white p-3 shadow-sm">
                <div className="flex justify-center">
                  <span className="text-xl animate-bounce" style={{ color: ORANGE }}>🛒</span>
                </div>
                <div className="mt-2 rounded-lg bg-[#F7F5F2] p-2.5">
                  <p className="text-[9px] font-medium text-[#1F1B16]">
                    Hey Sophia! I'm MyPlug, your personal shopping assistant.
                  </p>
                  <p className="mt-1 text-[8.5px] leading-snug text-[#6B645C]">
                    I can compare products, find the best prices, and help you make smarter buying decisions. Tell me what you're shopping for.
                  </p>
                </div>
                <div
                  className="mt-2.5 rounded-full py-2 text-center text-[9px] font-semibold text-white shadow-sm"
                  style={{ backgroundColor: TEAL }}
                >
                  Ask MyPlug anything for free
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StickyNoteSVG({ className = "" }: { className?: string }) {
  return (
    <svg width="720" height="640" viewBox="0 0 720 640" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap');
          .note-text { font-family: 'Caveat', cursive; }
        `}</style>
        <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000000" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* background sticky note, slightly rotated */}
      <g transform="rotate(-2 360 320)">
        <rect x="70" y="60" width="580" height="500" rx="14" fill="#FFF6E5" filter="url(#softShadow)" />
        <rect x="70" y="60" width="580" height="500" rx="14" fill="#FF6A00" opacity="0.04" />
      </g>

      {/* washi tape corners */}
      <rect x="60" y="30" width="110" height="34" rx="3" fill="#FF6A00" opacity="0.85" transform="rotate(-10 115 47)" />
      <rect x="560" y="34" width="110" height="34" rx="3" fill="#12294B" opacity="0.85" transform="rotate(8 615 51)" />

      {/* heading */}
      <text x="360" y="150" textAnchor="middle" className="note-text" fontSize="46" fontWeight="700" fill="#1F1B16" transform="rotate(-1 360 150)">
        What MyPlug does for you
      </text>

      {/* item 1 */}
      <g transform="rotate(-5 220 240)">
        <text x="220" y="240" textAnchor="middle" className="note-text" fontSize="34" fontWeight="700" fill="#FF6A00">
          Shop through chat
        </text>
        <path d="M155 250 q6 12 14 4" stroke="#FF6A00" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>

      {/* item 2 */}
      <g transform="rotate(4 500 250)">
        <text x="500" y="250" textAnchor="middle" className="note-text" fontSize="34" fontWeight="700" fill="#0F6E56">
          Gift a loved one
        </text>
        <path d="M430 260 l-10 10 -6 -14" stroke="#0F6E56" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* item 3 */}
      <g transform="rotate(-3 300 350)">
        <text x="300" y="350" textAnchor="middle" className="note-text" fontSize="34" fontWeight="700" fill="#12294B">
          Personalised recommendations
        </text>
      </g>

      {/* item 4 */}
      <g transform="rotate(5 380 450)">
        <text x="380" y="450" textAnchor="middle" className="note-text" fontSize="34" fontWeight="700" fill="#FF6A00">
          Best value for money
        </text>
        <path d="M550 440 l16 -4 -4 16" stroke="#FF6A00" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* small doodles for texture */}
      <g stroke="#1F1B16" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.55">
        <path d="M140 500 l10 10 20 -22" transform="rotate(-8 150 500)" />
        <circle cx="600" cy="520" r="16" transform="rotate(0 600 520)" strokeDasharray="3 5" />
      </g>
      <text x="140" y="540" className="note-text" fontSize="26" fill="#0F6E56" transform="rotate(-6 140 540)">M-Pesa · card · bank</text>

      {/* pushpin */}
      <circle cx="360" cy="66" r="10" fill="#E8590C" />
      <circle cx="360" cy="66" r="4" fill="#FFD9B8" />
    </svg>
  );
}

function AppleMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M16.365 1.43c0 1.14-.462 2.03-1.155 2.7-.72.7-1.87 1.24-2.9 1.16-.13-1.1.42-2.24 1.11-2.94.75-.76 2.03-1.32 2.94-1.42.03.17.005.34 0 .5zm3.11 16.6c-.53 1.22-.78 1.77-1.46 2.85-.95 1.5-2.29 3.37-3.95 3.39-1.48.02-1.86-.96-3.87-.95-2 .01-2.42.97-3.9.95-1.66-.02-2.93-1.7-3.88-3.2-2.66-4.17-2.94-9.06-1.3-11.67 1.17-1.87 3.01-2.96 4.73-2.96 1.76 0 2.86 1 4.32 1 1.4 0 2.27-1 4.32-1 1.53 0 3.15.83 4.31 2.27-3.78 2.07-3.17 7.46.68 9.32z" />
    </svg>
  );
}

function PlayMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <path d="M3.6 2.2 14.9 12 3.6 21.8c-.4-.2-.6-.6-.6-1.1V3.3c0-.5.2-.9.6-1.1z" fill="#EA4335" />
      <path d="M17.8 8.9 14.9 12l2.9 3.1 3.6-2.1c.6-.4.6-1.5 0-1.9l-3.6-2.2z" fill="#FBBC04" />
      <path d="M3.6 2.2 14.9 12l2.9-3.1L5.9 1.7c-.7-.4-1.6-.2-2.3.5z" fill="#34A853" />
      <path d="M3.6 21.8 14.9 12l2.9 3.1L5.9 22.3c-.7.4-1.6.2-2.3-.5z" fill="#4285F4" />
    </svg>
  );
}
