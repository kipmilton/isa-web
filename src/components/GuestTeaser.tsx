import React, { useEffect } from 'react';
import { useAuthModal } from '@/contexts/AuthModalContext';

interface Props {
  pageTitle: string;
  metaDescription: string;
  h1: string;
  body: string;
  ctaText: string;
  canonical?: string;
  onAuthClick?: () => void;
}

const GuestTeaser: React.FC<Props> = ({ pageTitle, metaDescription, h1, body, ctaText, canonical, onAuthClick }) => {
  const { openAuthModal } = useAuthModal();
  useEffect(() => {
    if (pageTitle) document.title = pageTitle;

    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('description', metaDescription || '');

    if (canonical) {
      let link = document.querySelector("link[rel='canonical']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonical;
    }
  }, [pageTitle, metaDescription, canonical]);

  const handleAuthClick = () => {
    if (onAuthClick) {
      onAuthClick();
    } else {
      openAuthModal();
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-start py-16 px-4">
      <header className="w-full max-w-4xl flex items-center justify-end space-x-3 mb-8">
        <button onClick={handleAuthClick} className="text-sm font-medium text-orange-600 bg-transparent border-none cursor-pointer p-0">Sign In</button>
        <button onClick={handleAuthClick} className="text-sm font-medium text-gray-700 bg-transparent border-none cursor-pointer p-0">Create Account</button>
      </header>

      <main className="w-full max-w-4xl text-center">
        <h1 className="text-3xl font-extrabold mb-4">{h1}</h1>
        <p className="text-gray-600 mb-6">{body}</p>

        <div className="space-x-3">
          <button onClick={handleAuthClick} className="inline-block px-6 py-3 bg-orange-600 text-white rounded-md font-medium cursor-pointer border-none">{ctaText}</button>
          <button onClick={handleAuthClick} className="inline-block px-6 py-3 border border-gray-200 rounded-md text-gray-700 cursor-pointer bg-transparent">Create an account</button>
        </div>

        <section className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <article className="p-4 border rounded-md text-left">
            <h3 className="font-semibold">Explore local sellers</h3>
            <p className="text-sm text-gray-600">Discover products from nearby shops and vendors across Kenya.</p>
          </article>
          <article className="p-4 border rounded-md text-left">
            <h3 className="font-semibold">Secure checkout</h3>
            <p className="text-sm text-gray-600">Fast, secure payments and multiple delivery options.</p>
          </article>
          <article className="p-4 border rounded-md text-left">
            <h3 className="font-semibold">Support local businesses</h3>
            <p className="text-sm text-gray-600">Help grow small businesses by shopping locally.</p>
          </article>
        </section>
      </main>
    </div>
  );
};

export default GuestTeaser;
