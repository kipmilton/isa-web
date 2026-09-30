// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  RotateCcw, 
  HelpCircle, 
  MessageSquare, 
  Package, 
  User, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Truck, 
  CreditCard, 
  ShieldCheck,
  ChevronRight,
  Search,
  AlertTriangle,
  Phone,
  Mail,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import SupportTicketDialog from '@/components/support/SupportTicketDialog';
import { useAuth } from '@/hooks/useAuth';
import useSEO from '@/hooks/useSEO';
import { PAGE_SEO } from '@/utils/seo/seoConfig';
import { generateFAQSchema } from '@/utils/seo/schemaMarkup';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuthModal } from '@/contexts/AuthModalContext';

type SectionType = 'returns' | 'faqs' | 'contact' | 'tracking' | 'account' | 'delete-account' | 'delete-my-data';

const HelpCenter: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSection, setActiveSection] = useState<SectionType>('returns');
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const { toast } = useToast();

  // Delete account state — hoisted here to comply with Rules of Hooks
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  // Delete my data request state
  const [deleteMyDataEmail, setDeleteMyDataEmail] = useState('');
  const [deleteMyDataPassword, setDeleteMyDataPassword] = useState('');
  const [deleteMyDataRequest, setDeleteMyDataRequest] = useState('');
  const [deleteMyDataSubmitting, setDeleteMyDataSubmitting] = useState(false);
  const [deleteMyDataSuccess, setDeleteMyDataSuccess] = useState(false);

  // SEO for help center
  useSEO({
    title: PAGE_SEO.helpCenter.title,
    description: PAGE_SEO.helpCenter.description,
    keywords: PAGE_SEO.helpCenter.keywords,
    url: 'https://www.myplug.co.ke/help-center',
    schema: generateFAQSchema()
  });

  useEffect(() => {
    const section = searchParams.get('section') as SectionType;
    if (section && ['returns', 'faqs', 'contact', 'tracking', 'account', 'delete-account', 'delete-my-data'].includes(section)) {
      setActiveSection(section);
    }
  }, [searchParams]);

  // Ensure page starts at top when navigating to Help Center
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, []);

  // Sync deleteEmail and delete-my-data email with logged-in user's email
  useEffect(() => {
    if (user?.email) {
      setDeleteEmail(user.email);
      setDeleteMyDataEmail(user.email);
    }
  }, [user]);

  const handleSectionChange = (section: SectionType) => {
    setActiveSection(section);
    setSearchParams({ section });
  };

  const sections = [
    { id: 'returns' as SectionType, label: 'Return Policies', icon: RotateCcw },
    { id: 'faqs' as SectionType, label: 'FAQs', icon: HelpCircle },
    { id: 'contact' as SectionType, label: 'Contact Support', icon: MessageSquare },
    { id: 'tracking' as SectionType, label: 'Order Tracking', icon: Package },
    { id: 'account' as SectionType, label: 'Account Management', icon: User },
    { id: 'delete-my-data' as SectionType, label: 'Delete My Data', icon: ShieldCheck },
    { id: 'delete-account' as SectionType, label: 'Delete Account', icon: AlertTriangle },
  ];

  // Non-returnable items
  const nonReturnableItems = [
    'Perishable goods (food items, flowers, etc.)',
    'Intimate/personal care items',
    'Custom-made or personalized products',
    'Downloaded digital products',
    'Items with broken seals (hygiene products)',
    'Gift cards and vouchers',
  ];

  // Return process steps
  const returnSteps = [
    {
      step: 1,
      title: 'Check Eligibility',
      description: 'Verify your item qualifies for return using our eligibility criteria provided during purchase, you should see "Eligible for return" button during checkout and on "My Orders" section.',
      icon: CheckCircle2,
    },
    {
      step: 2,
      title: 'Access Your Orders',
      description: 'Navigate to "My Orders" section and find the item you want to return.',
      icon: Package,
    },
    {
      step: 3,
      title: 'Initiate Return',
      description: 'Click on the item and select "Return Item" button. Note: This button is disabled after the return window expires.',
      icon: RotateCcw,
    },
    {
      step: 4,
      title: 'Fill Return Form',
      description: 'Select your reason, add description, and upload photos if applicable (for damaged items).',
      icon: MessageSquare,
    },
    {
      step: 5,
      title: 'Pickup Scheduling',
      description: 'After submission, a delivery person will be scheduled to pick up your item.',
      icon: Truck,
    },
    {
      step: 6,
      title: 'Item Inspection',
      description: 'Delivery person inspects the item at pickup, then takes it to our office for verification.',
      icon: Search,
    },
    {
      step: 7,
      title: 'Refund Processing',
      description: 'Once approved, your refund is credited to your MyPlug wallet for future purchases.',
      icon: CreditCard,
    },
  ];

  // FAQ categories
  const faqCategories = {
    returns: {
      title: 'About Returns',
      questions: [
        {
          q: 'What items can be returned?',
          a: 'Most items purchased on MyPlug can be returned within 7 days of delivery, provided they are unused, in original packaging, with all tags attached. Some categories like perishables, intimate items, and custom products cannot be returned.',
        },
        {
          q: 'How long do I have to return an item?',
          a: 'You have 7 days from the delivery date to initiate a return. After this period, the return button will be automatically disabled on your order.',
        },
        {
          q: 'What if my return window has expired?',
          a: 'Unfortunately, we cannot accept returns after the 7-day window. However, if you received a defective or wrong item, please contact our support team immediately as exceptions may apply.',
        },
        {
          q: 'Can I return a sale item?',
          a: 'Yes, sale items can be returned following the same policy as regular items, unless specifically marked as "Final Sale" or "Non-Returnable" at the time of purchase.',
        },
        {
          q: 'What if I received a damaged or defective item?',
          a: 'Please take photos of the damage and initiate a return immediately. Damaged/defective items are prioritized and may be eligible for express refunds.',
        },
      ],
    },
    process: {
      title: 'Return Process',
      questions: [
        {
          q: 'How do I start a return?',
          a: 'Go to "My Orders" in your account, find the order with the item you want to return, click on the item, and select "Return Item". Follow the prompts to complete your return request.',
        },
        {
          q: 'What information do I need to provide?',
          a: 'You\'ll need to select a return reason, provide a brief description, and optionally upload photos (recommended for damaged items). The more details you provide, the faster we can process your return.',
        },
        {
          q: 'Do I need to pay for return shipping?',
          a: 'No! MyPlug covers all return shipping costs. Our delivery personnel will pick up the item from your location at no charge.',
        },
        {
          q: 'When will the pickup happen?',
          a: 'After you submit your return request, you\'ll receive a confirmation with the scheduled pickup date and time, usually within 1-2 business days.',
        },
        {
          q: 'What happens during the inspection?',
          a: 'Our delivery person will briefly inspect the item at pickup to verify its condition matches your return request. A more detailed inspection happens at our office before approving the refund.',
        },
      ],
    },
    refunds: {
      title: 'Refunds',
      questions: [
        {
          q: 'When will I get my refund?',
          a: 'Refunds are typically processed within 3-5 business days after we receive and verify the returned item at our office.',
        },
        {
          q: 'Where does my refund go?',
          a: 'All refunds are credited to your MyPlug Wallet. You can use this balance for future purchases on our platform.',
        },
        {
          q: 'How do I use my wallet balance?',
          a: 'During checkout, your wallet balance will be automatically available as a payment option. You can choose to use all or part of your balance.',
        },
        {
          q: 'Can I get a refund to my original payment method instead of wallet?',
          a: 'Currently, all refunds are processed to your MyPlug Wallet for faster processing. For exceptional cases, please contact our support team.',
        },
        {
          q: 'What if my return is rejected?',
          a: 'If your return is rejected (due to damage, missing parts, etc.), you\'ll be notified with the reason. The item will be returned to you, and you can contact support if you believe this was an error.',
        },
      ],
    },
    general: {
      title: 'General Questions',
      questions: [
        {
          q: 'How do I create an account?',
          a: 'Click "Sign In" on the homepage, then select "Create Account". You can sign up using your email address or through Google/social login.',
        },
        {
          q: 'How do I track my order?',
          a: 'Go to "My Orders" in your account to see real-time status updates for all your orders. You\'ll also receive SMS and email notifications.',
        },
        {
          q: 'What payment methods do you accept?',
          a: 'We accept payments through PesaPal, which may offer mobile money, bank, and card options during checkout, plus MyPlug Wallet balance where available.',
        },
        {
          q: 'How does delivery work?',
          a: 'We offer doorstep delivery across Kenya. Delivery fees vary based on your location and the vendor\'s location. Estimated delivery is 2-3 business days.',
        },
        {
          q: 'Is my payment information secure?',
          a: 'Absolutely! We use industry-standard encryption and partner with trusted payment providers like PesaPal. We never store your payment card details.',
        },
      ],
    },
  };

  const renderReturnsSection = () => (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Return Policies & Procedures
        </h2>
        <p className="text-gray-600 max-w-2xl">
          At MyPlug, we want you to be completely satisfied with your purchase. If you're not happy, 
          we've made returns easy and hassle-free.
        </p>
      </div>

      {/* Return Eligibility */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Return Eligibility Checker
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <h4 className="font-semibold text-green-800 dark:text-green-300 flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-5 h-5" />
                Items Eligible for Return
              </h4>
              <ul className="space-y-2 text-sm text-green-700 dark:text-green-400">
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  Items returned within 7 days of delivery
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  Unused items in original condition
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  Items with original packaging and tags
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  Items with all accessories included
                </li>
              </ul>
            </div>

            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
              <h4 className="font-semibold text-red-800 dark:text-red-300 flex items-center gap-2 mb-3">
                <XCircle className="w-5 h-5" />
                Non-Returnable Items
              </h4>
              <ul className="space-y-2 text-sm text-red-700 dark:text-red-400">
                {nonReturnableItems.map((item, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-yellow-800 dark:text-yellow-300">Important Note</p>
              <p className="text-sm text-yellow-700 dark:text-yellow-400">
                The return window is 7 days from delivery. After this period, returns cannot be processed 
                except for manufacturer defects covered under warranty.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Return Process Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Return Process Flow
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {returnSteps.map((step) => (
              <div 
                key={step.step}
                className="flex gap-4 p-4 bg-gray-50 dark:bg-slate-800 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
              >
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold">
                    {step.step}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <step.icon className="w-4 h-4 text-primary" />
                    <h4 className="font-semibold text-gray-900 dark:text-white">{step.title}</h4>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">{step.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <Link to="/my-orders">
              <Button size="lg">
                <Package className="w-4 h-4 mr-2" />
                Go to My Orders
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Return Timeframes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Return Timeframes by Category
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { category: 'Electronics', days: 7, note: 'Unopened, sealed items only after 24hrs' },
              { category: 'Fashion & Apparel', days: 7, note: 'Tags must be attached' },
              { category: 'Home & Living', days: 7, note: 'Must be in original packaging' },
              { category: 'Beauty & Personal Care', days: 7, note: 'Sealed items only' },
              { category: 'Sports & Outdoors', days: 7, note: 'Unused condition required' },
              { category: 'Defective Items', days: 30, note: 'Photo evidence required' },
            ].map((item, index) => (
              <div key={index} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-900 dark:text-white">{item.category}</h4>
                  <Badge variant="secondary">{item.days} days</Badge>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{item.note}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderFAQsSection = () => (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Frequently Asked Questions
        </h2>
        <p className="text-gray-600 max-w-2xl">
          Find answers to common questions about shopping on MyPlug.
        </p>
        <div className="mt-4 relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search FAQs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {Object.entries(faqCategories).map(([key, category]) => (
        <Card key={key}>
          <CardHeader>
            <CardTitle>{category.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {category.questions
                .filter(
                  (faq) =>
                    !searchQuery ||
                    faq.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    faq.a.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((faq, index) => (
                  <AccordionItem key={index} value={`${key}-${index}`}>
                    <AccordionTrigger className="text-left">
                      {faq.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-gray-600 dark:text-gray-300">
                      {faq.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
            </Accordion>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const renderContactSection = () => (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Contact Support
        </h2>
        <p className="text-gray-600 max-w-2xl">
          Need help? Our support team is here for you. Choose the best way to reach us.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Card className="text-center">
          <CardContent className="pt-6">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Phone className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Call Us</h3>
            <p className="text-gray-600 mb-4">Mon - Fri, 8am - 6pm</p>
            <a href="tel:+254782009417" className="text-primary font-medium hover:underline">
              +254 782 009417
            </a>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="pt-6">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Email Us</h3>
            <p className="text-gray-600 mb-4">We reply within 24hrs</p>
            <a href="mailto:support@myplug.co.ke" className="text-primary font-medium">
              support@myplug.co.ke
            </a>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="pt-6">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Support Ticket</h3>
            <p className="text-gray-600 mb-4">Track your issue</p>
            {user ? (
              <SupportTicketDialog userId={user.id}>
                <Button>Create Ticket</Button>
              </SupportTicketDialog>
            ) : (
              <Button disabled>Sign in to create ticket</Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Before Contacting Support</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Check our FAQs</p>
                <p className="text-sm text-gray-500">Many questions are already answered there</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Have your order number ready</p>
                <p className="text-sm text-gray-500">Helps us locate your order quickly</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Take screenshots if applicable</p>
                <p className="text-sm text-gray-500">Visual evidence helps resolve issues faster</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Try Shop Though Chat</p>
                <p className="text-sm text-gray-500">Get instant help with common questions</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Legal and Privacy</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-gray-600 dark:text-gray-300">
            Read our full Privacy Policy for details on data collection, usage, retention, and your rights.
          </p>
          <Link to="/privacy-policy" className="shrink-0">
            <Button variant="outline">View Privacy Policy</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );

  const renderTrackingSection = () => (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Order Tracking
        </h2>
        <p className="text-gray-600 max-w-2xl">
          Track your orders in real-time and stay updated on delivery status.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <Package className="w-16 h-16 text-primary mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Track Your Orders</h3>
            <p className="text-gray-600 mb-6">
              View all your orders and their delivery status in one place.
            </p>
            <Link to="/my-orders">
              <Button size="lg">
                Go to My Orders
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Order Status Guide</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              { status: 'Pending', color: 'yellow', desc: 'Order received, awaiting processing' },
              { status: 'Processing', color: 'blue', desc: 'Order is being prepared by the vendor' },
              { status: 'Shipped', color: 'purple', desc: 'Order is on its way to you' },
              { status: 'Out for Delivery', color: 'orange', desc: 'Order is with the delivery person' },
              { status: 'Delivered', color: 'green', desc: 'Order has been delivered successfully' },
              { status: 'Cancelled', color: 'red', desc: 'Order was cancelled' },
            ].map((item, index) => (
              <div key={index} className="flex items-center gap-4 p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                <Badge variant={item.color === 'green' ? 'default' : 'secondary'} className={
                  item.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                  item.color === 'blue' ? 'bg-blue-100 text-blue-800' :
                  item.color === 'purple' ? 'bg-purple-100 text-purple-800' :
                  item.color === 'orange' ? 'bg-orange-100 text-orange-800' :
                  item.color === 'green' ? 'bg-green-100 text-green-800' :
                  'bg-red-100 text-red-800'
                }>
                  {item.status}
                </Badge>
                <span className="text-gray-600 dark:text-gray-300">{item.desc}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderAccountSection = () => (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Account Management
        </h2>
        <p className="text-gray-600 max-w-2xl">
          Manage your MyPlug account settings, preferences, and personal information.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Profile Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Update your name, phone number, date of birth, and profile photo from your account profile page.
            </p>
            {user ? (
              <Link to="/profile">
                <Button variant="outline" className="w-full">Go to Profile</Button>
              </Link>
            ) : (
              <Button variant="outline" className="w-full" onClick={openAuthModal}>
                Go to Profile
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Security & Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Change your password or manage login methods. Use a strong, unique password to keep your account safe.
            </p>
            {user ? (
              <Link to="/profile">
                <Button variant="outline" className="w-full">Manage Security</Button>
              </Link>
            ) : (
              <Button variant="outline" className="w-full" onClick={openAuthModal}>
                Manage Security
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              MyPlug Wallet
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              View your wallet balance, transaction history, and use your balance at checkout for faster payments.
            </p>
            {user ? (
              <Link to="/wallet">
                <Button variant="outline" className="w-full">View Wallet</Button>
              </Link>
            ) : (
              <Button variant="outline" className="w-full" onClick={openAuthModal}>
                View Wallet
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              Order History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              View all your past and current orders, track deliveries, and initiate returns from one place.
            </p>
            {user ? (
              <Link to="/my-orders">
                <Button variant="outline" className="w-full">View Orders</Button>
              </Link>
            ) : (
              <Button variant="outline" className="w-full" onClick={openAuthModal}>
                View Orders
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary" />
            Common Account Questions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            {[
              {
                q: 'How do I reset my password?',
                a: 'On the sign-in page, click "Forgot Password" and enter your email address. You\'ll receive a reset link within a few minutes. Check your spam folder if you don\'t see it.',
              },
              {
                q: 'Can I change my email address?',
                a: 'Currently, email address changes require contacting our support team. Please raise a support ticket or email us at support@myplug.co.ke with your request.',
              },
              {
                q: 'How do I update my delivery address?',
                a: 'You can add or update delivery addresses during checkout, or visit your Profile page to manage your saved addresses.',
              },
              {
                q: 'How do I request deletion of my personal data?',
                a: 'You can request the deletion of your personal data without deleting your account. Visit our Privacy Policy page or contact our support team at support@myplug.co.ke with your request. We will process your request within 30 days. Data that may be deleted includes your profile information, order history, and saved addresses. Some data may be retained for legal compliance or as required by law. For more details, please refer to our Privacy Policy.',
              },
              {
                q: 'How do I delete my account?',
                a: 'You can permanently delete your account from the "Delete Account" section in this Help Center. Note that this action is irreversible.',
              },
            ].map((faq, index) => (
              <AccordionItem key={index} value={`account-${index}`}>
                <AccordionTrigger className="text-left">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-gray-600 dark:text-gray-300">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h4 className="font-semibold text-red-600 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Delete Your Account
              </h4>
              <p className="text-sm text-gray-500 mt-1">
                Permanently remove your account and personal data. This cannot be undone.
              </p>
            </div>
            <Button
              variant="destructive"
              className="shrink-0"
              onClick={() => handleSectionChange('delete-account')}
            >
              Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const handleDeleteAccount = async () => {
    if (!deleteEmail || (!user && !deletePassword) || confirmText !== 'delete') {
      toast({
        title: "Error",
        description: user
          ? "Please type 'delete' to confirm"
          : "Please fill all fields correctly and type 'delete' to confirm",
        variant: "destructive",
      });
      return;
    }

    setIsDeleting(true);
    try {
      let userId = user?.id;

      if (!user) {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: deleteEmail,
          password: deletePassword,
        });

        if (authError) {
          toast({
            title: "Authentication Failed",
            description: "Invalid email or password",
            variant: "destructive",
          });
          return;
        }
        userId = authData.user.id;
      }

      const { error: deleteError } = await supabase.rpc('delete_user_account', {
        p_user_id: userId,
        p_reason: 'User requested deletion via help center',
      });

      if (deleteError) {
        toast({
          title: "Error",
          description: "Failed to delete account. Please try again.",
          variant: "destructive",
        });
        return;
      }

      await supabase.auth.signOut();

      setDeleteSuccess(true);
      toast({
        title: "Account Deleted",
        description: "Your account has been successfully deleted",
      });
    } catch (error) {
      console.error('Delete account error:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteMyDataRequest = async () => {
    const email = deleteMyDataEmail.trim();
    const password = deleteMyDataPassword;
    const requestText = deleteMyDataRequest.trim();

    if (!email || !password || !requestText) {
      toast({
        title: "Error",
        description: "Please fill in your email, password, and request details.",
        variant: "destructive",
      });
      return;
    }

    setDeleteMyDataSubmitting(true);
    try {
      let userId = user?.id;

      const normalizedEmail = user?.email || email;

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (authError || !authData.user) {
        toast({
          title: "Authentication Failed",
          description: "Invalid email or password. Please check your credentials.",
          variant: "destructive",
        });
        return;
      }

      userId = authData.user.id;

      const { error: ticketError } = await supabase
        .from('support_tickets')
        .insert({
          user_id: userId,
          title: 'Request to delete personal data',
          description: requestText,
          category: 'Data Privacy Complaint',
          priority: 'high',
        });

      if (ticketError) {
        throw ticketError;
      }

      setDeleteMyDataSuccess(true);
      setDeleteMyDataRequest('');
      toast({
        title: "Request Submitted",
        description: "Your data deletion request has been sent. We aim to resolve it within 72 hours.",
      });
    } catch (error) {
      console.error('Delete my data request error:', error);
      toast({
        title: "Error",
        description: "Unable to submit your request. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeleteMyDataSubmitting(false);
    }
  };

  const renderDeleteMyDataSection = () => {
    return (
      <div className="space-y-8">
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-6 md:p-8">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Request Data Deletion
          </h2>
          <p className="text-gray-600 max-w-2xl">
            Submit a request to delete some or all of your data without deleting your account. We will process your request within 72 hours.
          </p>
        </div>

        {deleteMyDataSuccess && (
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Your request has been submitted successfully. We will review it and complete deletion within 72 hours.
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Submit a Data Privacy Complaint</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="deleteDataEmail">Email Address</Label>
                <Input
                  id="deleteDataEmail"
                  type="email"
                  value={deleteMyDataEmail}
                  onChange={(e) => setDeleteMyDataEmail(e.target.value)}
                  placeholder="Enter your account email"
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="deleteDataPassword">Password</Label>
                <Input
                  id="deleteDataPassword"
                  type="password"
                  value={deleteMyDataPassword}
                  onChange={(e) => setDeleteMyDataPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="deleteDataRequest">What data should be deleted?</Label>
              <Textarea
                id="deleteDataRequest"
                value={deleteMyDataRequest}
                onChange={(e) => setDeleteMyDataRequest(e.target.value)}
                placeholder="e.g. Delete my order history and saved addresses"
                className="min-h-[140px] mt-1"
                required
              />
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
              <p className="font-semibold text-blue-900 mb-2">Need to delete cart or wishlist history?</p>
              <p className="text-sm text-blue-700">
                To clear your cart history, open your Cart page and remove all items. To clear wishlist history, go to Wishlist and remove saved items. These actions immediately remove your saved selections from the website and app.
              </p>
            </div>

            <Button
              type="button"
              onClick={handleDeleteMyDataRequest}
              disabled={deleteMyDataSubmitting || !deleteMyDataEmail || !deleteMyDataPassword || !deleteMyDataRequest.trim()}
              className="w-full"
            >
              {deleteMyDataSubmitting ? 'Submitting Request...' : 'Submit Data Deletion Request'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderDeleteAccountSection = () => {
    if (deleteSuccess) {
      return (
        <div className="space-y-8">
          <div className="bg-gradient-to-r from-green-50 to-green-100 rounded-xl p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-green-900 mb-2">
              Account Successfully Deleted
            </h2>
            <p className="text-green-700 mb-4">
              😢 We're sad to see you go, but you're welcome back anytime!
            </p>
            <p className="text-sm text-green-600">
              You can create a new account anytime using your email or a different one.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-8">
        <div className="bg-gradient-to-r from-red-50 to-red-100 rounded-xl p-6 md:p-8">
          <h2 className="text-2xl md:text-3xl font-bold text-red-900 mb-2">
            Delete Your Account
          </h2>
          <p className="text-red-700 max-w-2xl">
            This action cannot be undone. Please read carefully what will happen to your account.
          </p>
        </div>

        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              Important Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-red-50 rounded-lg p-4">
                <h4 className="font-semibold text-red-800 mb-3">What will be deleted:</h4>
                <ul className="space-y-2 text-sm text-red-700">
                  <li>• Your authentication credentials (password)</li>
                  <li>• Your name and email address</li>
                  <li>• Your phone number and date of birth</li>
                  <li>• You will not be able to log in again</li>
                </ul>
              </div>

              <div className="bg-blue-50 rounded-lg p-4">
                <h4 className="font-semibold text-blue-800 mb-3">What will be kept:</h4>
                <ul className="space-y-2 text-sm text-blue-700">
                  <li>• Your order history (anonymized)</li>
                  <li>• Gender and location data for analytics</li>
                  <li>• Data retained for 7 years (legal requirement)</li>
                </ul>
              </div>
            </div>

            <Alert className="border-yellow-200 bg-yellow-50">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-800">
                <strong>Warning:</strong> Once deleted, you cannot recover your account or any associated data.
                You won't be able to log in with this email address again.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Confirm Account Deletion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {user ? (
              <Alert className="border-blue-200 bg-blue-50">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800">
                  You are currently logged in as <strong>{user.email}</strong>.
                  No additional authentication required.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={deleteEmail}
                    onChange={(e) => setDeleteEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="password">Password</Label>
                  <div className="relative mt-1">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Enter your password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </>
            )}

            <div>
              <Label htmlFor="confirm">Type "delete" to confirm</Label>
              <Input
                id="confirm"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value.toLowerCase())}
                placeholder='Type "delete" here'
                className="mt-1"
              />
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-sm text-yellow-800">
                <strong>For Google/Apple sign-in users:</strong> If you created your account using Google or Apple,
                please sign in with that provider first, then go to your Profile Settings and click "Delete Account".
                This help center deletion is for email/password accounts only.
              </p>
            </div>

            <Button
              onClick={handleDeleteAccount}
              disabled={isDeleting || !deleteEmail || (!user && !deletePassword) || confirmText !== 'delete'}
              variant="destructive"
              className="w-full"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting Account...
                </>
              ) : (
                "Permanently Delete My Account"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-900 dark:text-white">Help Center</span>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Navigation */}
          <aside className="lg:w-64 flex-shrink-0">
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 shadow-sm sticky top-24">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Help Topics</h3>
              <nav className="space-y-1">
                {sections.map((section) => (
                  <button
                    key={section.id}
                    onClick={() => handleSectionChange(section.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeSection === section.id
                        ? 'bg-primary text-white'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <section.icon className="w-5 h-5" />
                    {section.label}
                  </button>
                ))}
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {activeSection === 'returns' && renderReturnsSection()}
            {activeSection === 'faqs' && renderFAQsSection()}
            {activeSection === 'contact' && renderContactSection()}
            {activeSection === 'tracking' && renderTrackingSection()}
            {activeSection === 'account' && renderAccountSection()}
            {activeSection === 'delete-my-data' && renderDeleteMyDataSection()}
            {activeSection === 'delete-account' && renderDeleteAccountSection()}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default HelpCenter;
