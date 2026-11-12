import React from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import ProductShareDialog from '@/components/sharing/ProductShareDialog';
import '@/index.css';
const state = window as any;
state.shareCalls = [];
state.copiedText = '';
state.rejectClipboard = false;
state.allowFiles = true;
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => {
  if (state.rejectClipboard) throw new Error('Clipboard denied');
  state.copiedText = value;
} } });
Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => state.allowFiles });
Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => {
  state.shareCalls.push({ text: data.text, files: data.files?.map(file => ({ name: file.name, size: file.size, type: file.type })) });
} });
const originalFetch = window.fetch.bind(window);
window.fetch = (input, init) => originalFetch(typeof input === 'string' && input.endsWith('/gifting-hero.jpg') ? '/gifting-hero.jpg' : input, init);
const product = { id: 'preview-product', name: 'Everyday essentials gift set', price: 2450, description: 'A thoughtful collection of everyday favourites. Carefully packed and ready to gift. '.repeat(6), main_image: `${location.origin}/gifting-hero.jpg` };
createRoot(document.getElementById('root')!).render(<><ProductShareDialog product={product} open onOpenChange={() => {}} /><Toaster /></>);
