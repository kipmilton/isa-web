// MyPlug SEO Configuration
export const SEO_CONFIG = {
  siteName: 'MyPlug',
  siteUrl: 'https://www.myplug.co.ke',
  slogan: 'Do It Anyway',
  tagline: 'Shop Through Chat',
  defaultTitle: 'MyPlug - Shop Through Chat Kenya | Ask MyPlug to Buy Online',
  defaultDescription: "Kenya's first Shop Through Chat marketplace. Browse products, chat with vendors, pay securely. Fast delivery in Nairobi & nationwide. Do It Anyway! 🛍️",
  defaultImage: 'https://www.myplug.co.ke/myplug-logo.png',
  locale: 'en_KE',
  twitterHandle: '@myplug_tech',
  facebookPage: 'https://facebook.com/myplug',
  instagramHandle: '@myplug.co.ke',
  tiktokUrl: 'https://www.tiktok.com/@myplug.co.ke/',
  linkedinUrl: 'https://www.linkedin.com/company/myplug-technologies',
  
  // Contact info
  email: 'support@myplug.co.ke',
  phone: '+254 782 009417',
  address: {
    city: 'Nairobi',
    country: 'Kenya',
    countryCode: 'KE'
  },
  
  // Payment methods
  paymentMethods: ['Mobile Money', 'Card', 'Cash on Delivery'],
  
  // Keywords
  primaryKeywords: [
    'MyPlug',
    'My Plug',
    'Ask MyPlug',
    'shop through chat',
    'shop through chat Kenya',
    'buy online Kenya',
    'online shopping Nairobi',
    'shop online',
    'chat to buy'
  ],
  
  // Location keywords
  locationKeywords: [
    'online shopping Nairobi',
    'Mombasa online vendors',
    'Kisumu marketplace',
    'buy online Eldoret',
    'Kenya online shopping'
  ]
};

// Page-specific SEO configurations
export const PAGE_SEO = {
  home: {
    title: 'MyPlug - Shop Through Chat Kenya | Ask MyPlug to Buy Online',
    description: "Kenya's first Shop Through Chat marketplace. Browse products, chat with vendors, pay securely. Fast delivery in Nairobi & nationwide. Do It Anyway! 🛍️",
    keywords: 'MyPlug, shop through chat, online shopping Kenya, chat shopping, Nairobi shopping, Ask MyPlug'
  },
  shop: {
    title: 'Shop Online | MyPlug Kenya - Browse & Buy Through Chat',
    description: 'Browse thousands of products on MyPlug. Shop electronics, fashion, home goods and more. Chat with vendors, secure payments, fast Nairobi delivery.',
    keywords: 'shop online Kenya, buy products Nairobi, electronics Kenya, fashion Kenya, MyPlug shop'
  },
  chat: {
    title: 'Ask MyPlug - Your Personal Shopping Assistant | Shop Through Chat',
    description: "Can't find what you need? Ask MyPlug and our chat assistants will help you find products, compare prices, and shop online easily in Kenya.",
    keywords: 'Ask MyPlug, chat shopping assistant, personal shopper Kenya, AI shopping, chat to buy'
  },
  gift: {
    title: 'Gift Someone Special | MyPlug Kenya - Send Gifts via Chat',
    description: 'Send thoughtful gifts to loved ones in Kenya with MyPlug. Easy gifting through chat, secure delivery nationwide. Perfect for birthdays, holidays & more.',
    keywords: 'gift delivery Kenya, send gifts Nairobi, online gifting, surprise gift Kenya, MyPlug gifts'
  },
  vendors: {
    title: 'Become a Vendor | Sell on MyPlug Kenya - Join Our Marketplace',
    description: 'Join MyPlug as a vendor and reach thousands of Kenyan shoppers. Easy setup, chat-based sales, secure payments. Start selling today!',
    keywords: 'sell on MyPlug, become vendor Kenya, online marketplace, sell products Nairobi, vendor registration'
  },
  helpCenter: {
    title: 'Help Center | MyPlug Kenya - FAQs, Support & Contact',
    description: 'Get help with your MyPlug orders, payments, and account. FAQs, contact support, returns policy. We\'re here to help you shop smarter.',
    keywords: 'MyPlug help, customer support Kenya, shopping help, order support, returns policy'
  },
  appSupport: {
    title: 'App Support | MyPlug - Account Help & Customer Service',
    description: 'Official MyPlug app support for account access, orders, payments, refunds, privacy, account deletion, and customer service contact information.',
    keywords: 'MyPlug app support, customer service, password reset, account deletion, privacy support, order help, MyPlug support'
  },
  privacyPolicy: {
    title: 'Privacy Policy | MyPlug Kenya',
    description: 'Read the MyPlug Privacy Policy for details on data collection, processing, retention, account deletion, and your privacy rights.',
    keywords: 'MyPlug privacy policy, data protection, GDPR transparency, account deletion, cookies policy'
  },
  product: (name: string, category: string, price: number) => ({
    title: `${name} - KES ${price.toLocaleString()} | Buy via Chat on MyPlug`,
    description: `Buy ${name} on MyPlug Kenya. Shop through chat, secure mobile payment, fast delivery in Nairobi. ${category} product available now.`,
    keywords: `${name}, ${category} Kenya, buy ${category}, MyPlug ${category}, shop ${category} online`
  }),
  category: (categoryName: string, productCount?: number) => ({
    title: `${categoryName} - Shop Through Chat | MyPlug Kenya`,
    description: `Buy ${categoryName} via chat in Kenya. Ask MyPlug to connect with verified vendors, pay securely, get fast delivery. ${productCount ? `Browse ${productCount} products now.` : 'Browse products now.'}`,
    keywords: `${categoryName} Kenya, buy ${categoryName} online, ${categoryName} Nairobi, shop ${categoryName}, MyPlug ${categoryName}`
  }),
  vendor: (vendorName: string) => ({
    title: `${vendorName} Store | Shop on MyPlug Kenya`,
    description: `Shop from ${vendorName} on MyPlug Kenya. Verified vendor, secure payments, fast delivery. Browse products and buy through chat.`,
    keywords: `${vendorName}, ${vendorName} store, shop ${vendorName}, MyPlug vendor`
  })
};

// FAQ Schema data
export const FAQ_DATA = {
  general: [
    {
      question: 'What is MyPlug?',
      answer: "MyPlug is Kenya's first Shop Through Chat marketplace. We connect buyers with vendors through an easy chat interface, making online shopping as simple as messaging a friend."
    },
    {
      question: 'How does Shop Through Chat work?',
      answer: 'Simply open the chat, tell us what you\'re looking for, and our AI assistant will help you find the perfect products from verified vendors. You can browse, compare prices, and complete your purchase all through chat.'
    },
    {
      question: 'What payment methods does MyPlug accept?',
      answer: 'We accept M-Pesa, Airtel Money, credit/debit cards, and Cash on Delivery. All payments are secure and protected.'
    },
    {
      question: 'How fast is delivery in Nairobi?',
      answer: 'Same-day delivery is available in Nairobi for orders placed before 2 PM. Nationwide delivery typically takes 2-5 business days depending on your location.'
    },
    {
      question: 'How do I become a vendor on MyPlug?',
      answer: 'Click "Join as Vendor" on our homepage, complete the registration form, and submit your business details. Our team will review and approve your application within 24-48 hours.'
    }
  ],
  shopping: [
    {
      question: 'Can I return items I purchased on MyPlug?',
      answer: 'Yes! We have a hassle-free return policy. If you\'re not satisfied with your purchase, you can initiate a return within 7 days of delivery through your order page or by chatting with our support team.'
    },
    {
      question: 'How do I track my order?',
      answer: 'You can track your order in real-time through the My Orders section. You\'ll also receive WhatsApp/SMS updates at each delivery milestone.'
    },
    {
      question: 'Is it safe to shop on MyPlug?',
      answer: 'Absolutely! All vendors are verified, payments are encrypted and secure, and we offer buyer protection on all purchases. Your data is never shared with third parties.'
    }
  ]
};
