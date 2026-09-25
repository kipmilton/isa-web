// @ts-nocheck
import { useEffect, useState } from 'react';
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { Link } from "react-router-dom";
import { Download, FileText, Shield, Lock, UserCheck, Trash2, Mail, ExternalLink } from 'lucide-react';
import { getActiveDocument, getDocumentUrl } from "@/services/legalDocumentService";

export default function PrivacyPolicyPage() {
  useSEO({
    title: PAGE_SEO.privacyPolicy.title || "Privacy Policy | MyPlug - Shop Through Chat",
    description: PAGE_SEO.privacyPolicy.description || "Learn how MyPlug collects, uses, and protects your personal data, including Google OAuth user data, in compliance with data protection laws.",
    keywords: PAGE_SEO.privacyPolicy.keywords || ["privacy policy", "data protection", "MyPlug privacy", "Google user data policy", "Kenya Data Protection Act"],
    url: "https://www.myplug.co.ke/privacy-policy",
  });

  const [url, setUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'customer' | 'vendor'>('customer');

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const doc = await getActiveDocument('privacy');
        if (doc) {
          const signedUrl = await getDocumentUrl(doc.file_path);
          if (isMounted) setUrl(signedUrl);
        }
      } catch (err) {
        console.warn('Error fetching legal doc PDF:', err);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col font-sans">
      <Header />

      <main className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-5xl">
        {/* Breadcrumb Navigation */}
        <div className="text-xs sm:text-sm text-slate-500 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="hover:text-orange-600 transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-900 dark:text-slate-100 font-medium">Privacy Policy</span>
          </div>

          {url && (
            <Button asChild variant="outline" size="sm" className="gap-2 text-xs border-slate-300">
              <a href={url} target="_blank" rel="noopener noreferrer">
                <Download className="h-3.5 w-3.5 text-orange-600" /> Download PDF
              </a>
            </Button>
          )}
        </div>

        {/* Hero Header */}
        <div className="mb-8 text-center sm:text-left bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-sm">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Shield className="w-3.5 h-3.5" /> Data Protection &amp; Privacy
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            MyPlug Privacy Policy
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl">
            MyPlug Technologies Limited (&ldquo;MyPlug&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) is committed to safeguarding your privacy and ensuring transparent handling of your personal information.
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-700 pt-4">
            <span><strong>Effective Date:</strong> January 1, 2026</span>
            <span>&bull;</span>
            <span><strong>Last Updated:</strong> March 2026</span>
            <span>&bull;</span>
            <span><strong>Governing Law:</strong> Kenya Data Protection Act, 2019</span>
          </div>
        </div>

        {/* Policy Content Card */}
        <Card className="border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden bg-white dark:bg-slate-800">
          <CardHeader className="border-b border-slate-100 dark:border-slate-700 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <CardTitle className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-orange-600" />
                <span>Legal Disclosures &amp; Terms</span>
              </CardTitle>
              <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="w-full sm:w-auto">
                <TabsList className="grid grid-cols-2 w-full sm:w-[280px]">
                  <TabsTrigger value="customer" className="text-xs font-medium">Customer Policy</TabsTrigger>
                  <TabsTrigger value="vendor" className="text-xs font-medium">Vendor Policy</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>

          <CardContent className="p-6 sm:p-10 text-slate-700 dark:text-slate-300 text-sm leading-relaxed space-y-8">
            {activeTab === 'customer' ? (
              <>
                {/* 1. Overview */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    1. Overview &amp; Scope
                  </h2>
                  <p>
                    This Privacy Policy applies to all users of the MyPlug platform, including our mobile applications, web interface (<a href="https://www.myplug.co.ke" className="text-orange-600 underline">https://www.myplug.co.ke</a>), and conversational chat shopping services.
                  </p>
                  <p>
                    By accessing or using MyPlug, you consent to the collection, storage, and processing of your personal information as detailed in this policy.
                  </p>
                </section>

                {/* 2. Google OAuth & Third-Party Authentication Policy */}
                <section className="space-y-3 bg-orange-50/60 dark:bg-slate-900/60 p-5 rounded-xl border border-orange-200/70 dark:border-slate-700">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Lock className="w-5 h-5 text-orange-600" />
                    2. Google API Services &amp; OAuth User Data Policy
                  </h2>
                  <p>
                    MyPlug offers single sign-on (SSO) via <strong>Google Sign-In</strong> to make authentication simple and secure. When you sign in with Google, we request access only to your basic Google profile details:
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li><strong>Email address:</strong> Used as your unique account identifier for signing in and delivering transactional updates.</li>
                    <li><strong>Name (First &amp; Last):</strong> Used to personalize your shopping experience, address you in chat, and label delivery packages.</li>
                    <li><strong>Profile photo URL:</strong> Displayed in your customer profile avatar.</li>
                  </ul>
                  <div className="mt-3 p-3.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
                    <p className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                      Our Commitments Regarding Google User Data:
                    </p>
                    <ul className="list-disc ml-5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                      <li><strong>Limited Use:</strong> MyPlug uses Google user data strictly to provide user-facing features (account creation, authentication, profile setup, and order management).</li>
                      <li><strong>No Unauthorized Sharing:</strong> We do NOT sell, rent, or transfer Google user data to data brokers, advertising networks, or unauthorized third parties.</li>
                      <li><strong>No Misuse in AI Training:</strong> Google user data is NOT used to train generalized artificial intelligence or machine learning models without your explicit consent.</li>
                      <li><strong>Google Compliance:</strong> MyPlug&apos;s use and transfer of information received from Google APIs to any other app adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-orange-600 underline font-medium inline-flex items-center gap-1">Google API Services User Data Policy <ExternalLink className="w-3 h-3" /></a>, including the Limited Use requirements.</li>
                    </ul>
                  </div>
                </section>

                {/* 3. Information We Collect */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    3. Information We Collect
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">3.1 Information You Provide Directly</h3>
                      <ul className="list-disc ml-6 mt-1 space-y-1">
                        <li><strong>Account Details:</strong> Full name, email address, phone number, date of birth, gender, and delivery location.</li>
                        <li><strong>Chat &amp; Shopping Requests:</strong> Queries, product preferences, clothing sizes, colors, and search criteria shared during chat shopping.</li>
                        <li><strong>Order &amp; Delivery Information:</strong> Physical delivery address, recipient contact details, and special delivery instructions.</li>
                        <li><strong>Payment Information:</strong> Mobile money transaction IDs (e.g., M-Pesa receipt codes). Note: Full payment processing is handled securely by licensed payment providers; MyPlug does not store credit card numbers or PINs.</li>
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">3.2 Information Collected Automatically</h3>
                      <ul className="list-disc ml-6 mt-1 space-y-1">
                        <li><strong>Device &amp; Connection Data:</strong> IP address, device type, browser version, operating system, and unique device identifiers.</li>
                        <li><strong>Usage Analytics:</strong> Pages viewed, products searched, referral sources, and interaction duration to improve platform performance.</li>
                        <li><strong>Cookies &amp; Local Storage:</strong> Session tokens and user preferences stored securely in your browser to maintain active login sessions.</li>
                      </ul>
                    </div>
                  </div>
                </section>

                {/* 4. How We Use Your Information */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    4. How We Use Your Information
                  </h2>
                  <ul className="list-disc ml-6 space-y-1.5">
                    <li><strong>Service Fulfillment:</strong> Matching your chat shopping requests with verified merchants, processing purchases, and coordinating door-to-door delivery.</li>
                    <li><strong>Customer Support:</strong> Responding to questions, resolving disputes, and providing live order tracking updates.</li>
                    <li><strong>Platform Security &amp; Fraud Prevention:</strong> Verifying user identities, detecting unauthorized logins, and safeguarding merchant and consumer transactions.</li>
                    <li><strong>Personalization:</strong> Recommending relevant products and deals based on your browsing and shopping history.</li>
                    <li><strong>Legal &amp; Regulatory Compliance:</strong> Complying with tax laws, commercial regulations, and statutory recordkeeping in Kenya.</li>
                  </ul>
                </section>

                {/* 5. Data Sharing & Third Parties */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    5. How We Share Your Information
                  </h2>
                  <p>We only share your information with trusted third parties under strict confidentiality agreements:</p>
                  <ul className="list-disc ml-6 space-y-1.5">
                    <li><strong>Verified Vendors:</strong> We share order item details, recipient name, delivery location, and contact number so merchants can fulfill and package your order.</li>
                    <li><strong>Couriers &amp; Delivery Personnel:</strong> Delivery addresses and phone numbers are shared with riders to ensure accurate dispatch and delivery.</li>
                    <li><strong>Payment Gateways &amp; Financial Partners:</strong> Transaction values and identifiers shared with authorized payment gateways (e.g. Safaricom M-Pesa, Paystack).</li>
                    <li><strong>Infrastructure &amp; Cloud Providers:</strong> Encrypted databases hosted on secure cloud providers (e.g. Supabase, AWS, Vercel) compliant with ISO/IEC 27001 security standards.</li>
                    <li><strong>Legal Authorities:</strong> When strictly mandated by valid legal processes, court orders, or Kenyan law enforcement inquiries.</li>
                  </ul>
                </section>

                {/* 6. Data Security & Retention */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    6. Data Security &amp; Retention
                  </h2>
                  <p>
                    We implement industry-standard administrative, technical, and physical safeguards to protect your personal data, including HTTPS/TLS encryption in transit, row-level database security, and strict least-privilege employee access controls.
                  </p>
                  <p>
                    We retain personal information for as long as your account remains active or as necessary to provide services, resolve disputes, enforce contracts, and satisfy statutory tax and financial reporting requirements (typically 7 years for commercial transactions under Kenyan law).
                  </p>
                </section>

                {/* 7. Your Data Rights & Account Deletion */}
                <section className="space-y-3 bg-slate-50 dark:bg-slate-900/50 p-5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Trash2 className="w-5 h-5 text-orange-600" />
                    7. Your Rights &amp; Data Deletion
                  </h2>
                  <p>Under the Kenya Data Protection Act, 2019, you have the following rights:</p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li><strong>Right to Access:</strong> Request a copy of all personal data MyPlug holds about you.</li>
                    <li><strong>Right to Rectification:</strong> Edit or correct inaccurate profile information in your account settings.</li>
                    <li><strong>Right to Erasure (Deletion):</strong> Request complete deletion of your account and personal data.</li>
                    <li><strong>Right to Object &amp; Opt-Out:</strong> Unsubscribe from marketing communications at any time.</li>
                  </ul>
                  <div className="mt-3 p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                    <strong>How to Request Account &amp; Data Deletion:</strong>
                    <p className="mt-1">
                      You can request immediate deletion of your account and associated personal data by emailing our Data Protection team at <a href="mailto:privacy@myplug.co.ke" className="text-orange-600 underline font-medium">privacy@myplug.co.ke</a> or <a href="mailto:support@myplug.co.ke" className="text-orange-600 underline font-medium">support@myplug.co.ke</a> with the subject line <em>&ldquo;Account Deletion Request&rdquo;</em>. We will process and confirm your request within 14 business days.
                    </p>
                  </div>
                </section>

                {/* 8. Contact Information */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    8. Contact Information &amp; Data Protection Officer
                  </h2>
                  <p>If you have any questions, concerns, or requests regarding this Privacy Policy, please contact us:</p>
                  <div className="bg-slate-100 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                    <p><strong>Company Name:</strong> MyPlug Technologies Limited</p>
                    <p><strong>Support Email:</strong> <a href="mailto:support@myplug.co.ke" className="text-orange-600 underline">support@myplug.co.ke</a></p>
                    <p><strong>Privacy Inquiries:</strong> <a href="mailto:privacy@myplug.co.ke" className="text-orange-600 underline">privacy@myplug.co.ke</a></p>
                    <p><strong>Location:</strong> Nairobi, Kenya</p>
                    <p><strong>Website:</strong> <a href="https://www.myplug.co.ke" target="_blank" rel="noopener noreferrer" className="text-orange-600 underline">https://www.myplug.co.ke</a></p>
                  </div>
                </section>
              </>
            ) : (
              <>
                {/* Vendor Privacy Policy Content */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    1. Vendor Data Collection &amp; Business Verification
                  </h2>
                  <p>
                    This section applies to merchants, vendors, and store owners registering on the MyPlug marketplace. To comply with commercial regulations and prevent marketplace fraud, we collect:
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li><strong>Business Information:</strong> Registered business name, trade name, KRA PIN, Business Permit/Registration Certificate, and physical shop address.</li>
                    <li><strong>Representative Details:</strong> Full name, national ID/Passport number, phone number, and official business email address.</li>
                    <li><strong>Settlement &amp; Payout Accounts:</strong> Bank account details and M-Pesa Business Till/Paybill numbers for order revenue disbursements.</li>
                    <li><strong>Product Listings:</strong> Item descriptions, images, pricing, inventory counts, and brand trademarks.</li>
                  </ul>
                </section>

                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    2. Purpose of Vendor Data Processing
                  </h2>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Verifying business legitimacy and merchant onboarding approval.</li>
                    <li>Processing payments, commissions, settlements, and tax withholding where required by Kenyan law.</li>
                    <li>Publishing approved product listings to customers through our web and mobile chat shopping interfaces.</li>
                    <li>Preventing counterfeit sales, fraudulent transactions, and platform misuse.</li>
                    <li>Communicating critical policy changes, order fulfillment updates, and platform analytics.</li>
                  </ul>
                </section>

                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-2">
                    3. Vendor Data Sharing &amp; Security
                  </h2>
                  <p>
                    Vendor data is shared strictly on a need-to-know basis with payment processors, delivery couriers, and regulatory authorities. All financial records and identification documents are stored using AES-256 encryption.
                  </p>
                  <p>
                    For vendor data inquiries, contact <a href="mailto:support@myplug.co.ke" className="text-orange-600 underline">support@myplug.co.ke</a>.
                  </p>
                </section>
              </>
            )}
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
