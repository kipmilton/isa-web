// MyPlug SEO Configuration
export const SEO_CONFIG = {
  siteName: 'MyPlug',
  siteUrl: 'https://www.myplug.co.ke',
  tagline: 'Shop Through Chat Kenya',
  defaultTitle: 'MyPlug Kenya — Shop Through Chat | Order with us now & Get same-Day Delivery',
  defaultDescription: "Shop through chat on MyPlug — one of the best online shops in Kenya for gifting, gift ideas, shopping ideas, electronics, fashion, swimwear, beauty, and home essentials. Order with M-Pesa and get fast same-day delivery.",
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
    'best online shops in Kenya',
    'best online store Nairobi',
    'where to buy online in Kenya',
    'gifting Kenya',
    'gift ideas Kenya',
    'where to get gift ideas Nairobi',
    'send gifts Kenya',
    'shopping ideas Kenya',
    'where to get shopping ideas',
    'shopping vouchers Kenya',
    'online shopping vouchers Nairobi',
    'MyPlug promo code',
    'MyPlug discount code',
    'MyPlug voucher',
    'promo codes Kenya',
    'MYPLUG5',
    'personal shopping assistant Kenya',
    'online shopping Nairobi',
    'M-Pesa online shopping',
    'conversational shopping Kenya',
    'same-day delivery Nairobi',
    'verified vendors Kenya'
  ],
  
  // Location keywords
  locationKeywords: [
    'best online shops Nairobi',
    'gift delivery Nairobi',
    'Mombasa online shops',
    'Kisumu online shopping',
    'buy online Eldoret',
    'Nakuru online shopping',
    'Kenya online shopping'
  ]
};

// Page-specific SEO configurations
export const PAGE_SEO = {
  home: {
    title: 'MyPlug Kenya — Shop Through Chat | Order with us now & Get same-Day Delivery',
    description: "Shop through chat on MyPlug — one of the best online shops in Kenya for gifting, gift ideas, shopping ideas, electronics, fashion, swimwear, beauty, and home essentials. Order with M-Pesa and get fast same-day delivery in Nairobi & nationwide.",
    keywords: 'MyPlug, shop through chat, best online shops in Kenya, where to buy online Kenya, gifting Kenya, gift ideas Kenya, shopping ideas Kenya, M-Pesa shopping, Ask MyPlug, same day delivery Nairobi'
  },
  shop: {
    title: 'Best Online Shop in Kenya | Where to Buy Products & Gifts — MyPlug',
    description: 'Find where to buy electronics, fashion, swimwear, beauty, home decor, and gifts in Kenya from verified local sellers. Get shopping ideas, order through chat, and enjoy same-day delivery.',
    keywords: 'best online shops in Kenya, where to buy online Kenya, shopping ideas Kenya, electronics Kenya, fashion Nairobi, swimwear Kenya, home decor Kenya, gift shop Kenya, verified sellers Nairobi'
  },
  chat: {
    title: 'Ask MyPlug — Shop Through Chat, Gift Ideas & Shopping Ideas in Kenya',
    description: "Looking for gift ideas, shopping ideas, or where to buy a specific product in Kenya? Ask MyPlug in chat to get instant tailored recommendations from verified vendors and order with same-day delivery.",
    keywords: 'Ask MyPlug, shop through chat, gift ideas Kenya, shopping ideas Kenya, where to get gift ideas, where to get shopping ideas, personal shopper Kenya, order via chat, conversational shopping'
  },
  gift: {
    title: 'Gifting & Gift Ideas in Kenya | Send Gifts Online with Same-Day Delivery — MyPlug',
    description: 'Looking for where to get gift ideas or send gifts in Kenya? Discover curated birthday, anniversary, romantic, and corporate gifts on MyPlug. Order through chat for same-day gift delivery in Nairobi & nationwide.',
    keywords: 'gifting Kenya, gift ideas Kenya, where to get gift ideas Nairobi, gift delivery Kenya, send gifts Nairobi, birthday gift ideas Kenya, anniversary gifts Nairobi, surprise gift delivery Kenya, corporate gifts Kenya, MyPlug gifts'
  },
  promo: (code: string = 'MYPLUG5', discountPercent: number = 5) => ({
    title: `MyPlug Promo Code ${code} — ${discountPercent}% Off Shopping Voucher in Kenya | MyPlug`,
    description: `Claim your MyPlug shopping voucher and promo code (${code}) for ${discountPercent}% off orders in Kenya. Shop electronics, fashion, gifts, beauty, and home essentials through chat with same-day delivery in Nairobi & nationwide.`,
    keywords: `MyPlug promo code, ${code}, MyPlug voucher, MyPlug discount code, shopping vouchers Kenya, online shopping vouchers Nairobi, promo codes Kenya, discount codes Kenya, MyPlug deals, ${discountPercent}% off MyPlug, shopping offers Nairobi`
  }),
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
    title: `${name} — KSh ${price.toLocaleString()} | Order on MyPlug Kenya`,
    description: `Where to buy ${name} in Kenya? Order ${name} on MyPlug at KSh ${price.toLocaleString()}. Shop ${category} through chat with secure M-Pesa payment and same-day delivery in Nairobi & nationwide.`,
    keywords: `${name}, where to buy ${name} in Kenya, buy ${name} Nairobi, ${category} Kenya, best online shop for ${category} Kenya, ${name} gift idea Kenya, MyPlug ${category}`
  }),
  category: (categoryName: string, productCount?: number) => ({
    title: `${categoryName} in Kenya — Where to Buy Online | MyPlug`,
    description: `Looking for where to buy ${categoryName} in Kenya? Shop verified vendors on MyPlug, get shopping and gift ideas through chat, pay with M-Pesa, and enjoy fast same-day delivery. ${productCount ? `Explore ${productCount}+ items now.` : 'Explore top products now.'}`,
    keywords: `${categoryName} Kenya, where to buy ${categoryName} in Kenya, best online shop for ${categoryName} Nairobi, ${categoryName} gift ideas Kenya, ${categoryName} prices Kenya, MyPlug ${categoryName}`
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
      question: 'Where can I get gift ideas and send gifts online in Kenya?',
      answer: 'MyPlug makes gifting in Kenya effortless. Chat with Ask MyPlug, share the occasion and budget, and get instant curated gift ideas—from electronics and fashion to home decor, beauty sets, and surprises—with same-day gift delivery in Nairobi and nationwide.'
    },
    {
      question: 'Where can I get shopping ideas or find where to buy products in Kenya?',
      answer: 'Ask MyPlug in chat or browse our catalog to find verified Kenyan sellers across electronics, fashion, swimwear, beauty, home decor, and unique gifts. Get tailored shopping ideas and order securely with M-Pesa for fast doorstep delivery.'
    },
    {
      question: 'Does MyPlug have promo codes, discount codes, or shopping vouchers in Kenya?',
      answer: 'Yes! Visit www.myplug.co.ke/promo/launch to claim active MyPlug promo codes and shopping vouchers (such as MYPLUG5 for 5% off orders) and apply them at checkout for instant savings across Kenya.'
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
