// MyPlug SEO Configuration
export const SEO_CONFIG = {
  siteName: 'MyPlug',
  siteUrl: 'https://www.myplug.co.ke',
  tagline: 'Shop Through Chat Kenya',
  defaultTitle: 'MyPlug Kenya — Shop Through Chat | Online Marketplace & Same-Day Delivery',
  defaultDescription: "Kenya's premier Shop Through Chat marketplace. Shop electronics, fashion, swimwear, beauty, and home goods with secure M-Pesa payments and fast same-day delivery.",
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
  paymentMethods: ['M-Pesa', 'Airtel Money', 'Card', 'Cash on Delivery'],
  
  // Keywords
  primaryKeywords: [
    'MyPlug',
    'My Plug Kenya',
    'Ask MyPlug',
    'shop through chat',
    'shop through chat Kenya',
    'buy online Kenya',
    'online shopping Nairobi',
    'M-Pesa online shopping',
    'Kenya online marketplace',
    'conversational shopping Kenya',
    'same-day delivery Nairobi',
    'verified vendors Kenya'
  ],
  
  // Location keywords
  locationKeywords: [
    'online shopping Nairobi',
    'Mombasa online vendors',
    'Kisumu marketplace',
    'buy online Eldoret',
    'Nakuru online shopping',
    'Kenya online shopping'
  ]
};

// Page-specific SEO configurations
export const PAGE_SEO = {
  home: {
    title: 'MyPlug Kenya — Shop Through Chat | Online Marketplace & Same-Day Delivery',
    description: "Kenya's premier Shop Through Chat marketplace. Shop electronics, fashion, swimwear, beauty, and home goods with secure M-Pesa payments and fast same-day delivery in Nairobi & nationwide.",
    keywords: 'MyPlug, shop through chat, online shopping Kenya, M-Pesa shopping, Nairobi marketplace, buy online Kenya, Ask MyPlug, same day delivery Nairobi'
  },
  shop: {
    title: 'Online Shopping in Kenya | Browse & Buy Through Chat — MyPlug',
    description: 'Explore thousands of products across electronics, fashion, swimwear, beauty, and home decor from verified Kenyan sellers. Instant chat orders and fast delivery.',
    keywords: 'shop online Kenya, electronics Kenya, fashion Nairobi, swimwear Kenya, home appliances Kenya, verified sellers Nairobi, buy online Kenya'
  },
  chat: {
    title: 'Ask MyPlug — Your Personal Chat Shopping Assistant | Shop in Kenya',
    description: "Can't find what you need? Ask MyPlug. Chat directly to discover products, compare vendor prices, and complete your purchase instantly in Kenya.",
    keywords: 'Ask MyPlug, chat shopping, personal shopper Kenya, order via chat, find products Nairobi, conversational shopping'
  },
  gift: {
    title: 'Send Gifts Online in Kenya | Gift Delivery via Chat — MyPlug',
    description: 'Send thoughtful gifts, flowers, gift boxes, and surprises to loved ones across Kenya with MyPlug. Easy ordering through chat with reliable nationwide delivery.',
    keywords: 'gift delivery Kenya, send gifts Nairobi, online gifting Kenya, surprise gift Nairobi, flowers delivery Kenya, MyPlug gifts'
  },
  vendors: {
    title: 'Sell on MyPlug Kenya | Join Our Vendor Marketplace',
    description: 'Reach thousands of shoppers across Kenya by joining MyPlug. Zero hassle setup, direct chat sales, automated payouts, and fast customer fulfillment.',
    keywords: 'sell on MyPlug, become vendor Kenya, merchant registration Nairobi, online seller Kenya, vendor marketplace Kenya'
  },
  helpCenter: {
    title: 'Help Center & Support | MyPlug Kenya — FAQs & Order Assistance',
    description: 'Get fast support with your MyPlug orders, M-Pesa payments, deliveries, returns, and vendor accounts. We are here to help you shop seamlessly.',
    keywords: 'MyPlug help, customer care Kenya, order tracking, return policy, M-Pesa payment help, shopping assistance Nairobi'
  },
  appSupport: {
    title: 'App Support & Help Center | MyPlug Kenya',
    description: 'Official MyPlug app support for customer accounts, orders, tracking, M-Pesa payments, refunds, privacy rights, and direct customer care.',
    keywords: 'MyPlug app support, customer service Kenya, account help, order support, payment issues, MyPlug contact'
  },
  privacyPolicy: {
    title: 'Privacy Policy | MyPlug Kenya',
    description: 'Learn how MyPlug protects your personal data, secures transactions, respects your privacy, and complies with data protection regulations.',
    keywords: 'MyPlug privacy policy, data protection Kenya, user privacy, secure shopping, terms of use'
  },
  product: (name: string, category: string, price: number) => ({
    title: `${name} — KSh ${price.toLocaleString()} | Buy on MyPlug Kenya`,
    description: `Buy ${name} at the best price on MyPlug Kenya. Shop ${category} through chat with secure M-Pesa payment and same-day delivery in Nairobi.`,
    keywords: `${name}, buy ${name} Kenya, ${category} Nairobi, shop ${category} online, MyPlug ${category}`
  }),
  category: (categoryName: string, productCount?: number) => ({
    title: `${categoryName} — Buy Online in Kenya | MyPlug Marketplace`,
    description: `Shop the best deals on ${categoryName} in Kenya. Connect with verified vendors, pay with M-Pesa, and enjoy fast same-day delivery. ${productCount ? `Explore ${productCount}+ items now.` : 'Explore top products now.'}`,
    keywords: `${categoryName} Kenya, buy ${categoryName} Nairobi, ${categoryName} online shop, ${categoryName} prices Kenya, MyPlug ${categoryName}`
  }),
  vendor: (vendorName: string) => ({
    title: `${vendorName} Store | Shop Verified on MyPlug Kenya`,
    description: `Shop authentic products from ${vendorName} on MyPlug Kenya. Enjoy verified quality, direct chat support, secure payments, and fast doorstep delivery.`,
    keywords: `${vendorName}, ${vendorName} store Nairobi, shop ${vendorName} Kenya, MyPlug vendor`
  })
};

// FAQ Schema data
export const FAQ_DATA = {
  general: [
    {
      question: 'What is MyPlug?',
      answer: "MyPlug is Kenya's premier Shop Through Chat marketplace. We connect shoppers directly with verified local vendors through a simple, interactive chat interface, making online shopping as easy as sending a message."
    },
    {
      question: 'How does Shop Through Chat work?',
      answer: 'Simply open the chat, type what you are looking for, and our smart shopping assistant will instantly match you with top products from verified vendors. You can compare prices, select variants (sizes, colors), and checkout securely—all inside the conversation.'
    },
    {
      question: 'What payment methods does MyPlug accept?',
      answer: 'We accept M-Pesa, Airtel Money, Visa, Mastercard, and Cash on Delivery on eligible items. All payments are encrypted and secure.'
    },
    {
      question: 'How fast is delivery in Nairobi and across Kenya?',
      answer: 'Same-day delivery is available in Nairobi for orders placed before 2 PM. Nationwide delivery across Kenya typically takes 1-3 business days depending on your county.'
    },
    {
      question: 'How do I become a vendor on MyPlug?',
      answer: 'Click "Sell on MyPlug" or visit our vendor portal, complete your business profile, and submit your catalog. Our merchant onboarding team approves verified sellers within 24 hours.'
    }
  ],
  shopping: [
    {
      question: 'Can I return items I purchased on MyPlug?',
      answer: 'Yes! We offer a straightforward 7-day return policy for eligible products. If your item does not fit or does not match description, initiate a return from your order history or chat with our support team.'
    },
    {
      question: 'How do I track my order?',
      answer: 'You can track your package live in the My Orders section with real-time rider updates and SMS/WhatsApp delivery notifications.'
    },
    {
      question: 'Is it safe to shop on MyPlug?',
      answer: 'Yes, 100%. All sellers are thoroughly vetted, payments are held securely with buyer protection, and your personal data is never shared with third parties.'
    }
  ]
};
