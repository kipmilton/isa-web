import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { Link } from "react-router-dom";

export default function PrivacyPolicyPage() {
  useSEO({
    title: PAGE_SEO.privacyPolicy.title,
    description: PAGE_SEO.privacyPolicy.description,
    keywords: PAGE_SEO.privacyPolicy.keywords,
    url: "https://www.myplug.co.ke/privacy-policy",
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-sm text-gray-500 mb-5">
            <Link to="/" className="hover:text-primary">
              Home
            </Link>
            <span className="mx-2">/</span>
            <span className="text-gray-800 dark:text-gray-200">Privacy Policy</span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Privacy Policy for MyPlug</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-300">Effective Date: February 23, 2026</p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                This policy applies to the MyPlug mobile app and website.
              </p>
            </CardHeader>

            <CardContent className="space-y-6 text-sm text-gray-700 dark:text-gray-200 leading-6">
              <section>
                <p>
                  Welcome to MyPlug. This Privacy Policy explains how MyPlug ("we," "us," or "our")
                  collects, uses, discloses, and protects your information when you use our ecommerce
                  mobile app and website (collectively, the "Service"). MyPlug enables users to browse
                  and purchase physical goods.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">1. Information We Collect</h2>
                <p className="mb-2">We collect the following categories of personal and technical information:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Name</li>
                  <li>Email address</li>
                  <li>Phone number</li>
                  <li>Shipping address</li>
                  <li>Order history</li>
                  <li>Authentication profile details from Google Sign-In and Sign in with Apple</li>
                  <li>
                    Device and technical information (such as device type, operating system, app version,
                    IP address, and usage events where applicable)
                  </li>
                  <li>Push notification token and preferences (if notifications are enabled)</li>
                </ul>
                <p className="mt-2">We use Supabase as our authentication and database provider.</p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">2. How We Use Your Data</h2>
                <p className="mb-2">We process personal data for clear, specific, and legitimate purposes, including to:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Create and manage user accounts</li>
                  <li>Authenticate users and secure access</li>
                  <li>Process and fulfill orders for physical goods</li>
                  <li>Provide shipping, delivery, and order status updates</li>
                  <li>Respond to support and service requests</li>
                  <li>Send transactional notifications and, where permitted, promotional messages</li>
                  <li>Improve app functionality, reliability, and user experience</li>
                  <li>Detect fraud, abuse, and security risks</li>
                  <li>Comply with legal and regulatory obligations</li>
                </ul>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">3. Payments and Financial Data</h2>
                <p>
                  MyPlug supports online payments through third-party providers, including M-Pesa,
                  Stripe, and PayPal (as available by region and integration status). Payments are
                  processed securely by these payment partners.
                </p>
                <p className="mt-2">
                  We do not store full card numbers, CVV codes, or complete card credentials on our systems.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">4. Data Sharing With Third Parties</h2>
                <p className="mb-2">We may share data with trusted third parties only where necessary to operate the Service:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Supabase for authentication and database infrastructure</li>
                  <li>Google and Apple for social sign-in authentication flows</li>
                  <li>Payment providers (for example M-Pesa, Stripe, and PayPal) to process payments</li>
                  <li>Delivery and logistics partners for order fulfillment</li>
                  <li>Analytics, security, and infrastructure providers acting on our behalf</li>
                  <li>Regulators, courts, or law enforcement when required by law</li>
                </ul>
                <p className="mt-2">We do not sell your personal data.</p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">5. Data Retention</h2>
                <p>
                  We retain personal data only for as long as necessary to provide the Service, fulfill
                  transactions, resolve disputes, enforce agreements, and meet legal obligations. Retention
                  periods vary by data type and legal requirements.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">6. Your Privacy Rights</h2>
                <p className="mb-2">Consistent with GDPR-style transparency principles, you may have the right to:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Access the personal data we hold about you</li>
                  <li>Request correction of inaccurate or incomplete data</li>
                  <li>Request deletion of your personal data, subject to legal exceptions</li>
                  <li>Object to or request restriction of certain processing activities</li>
                  <li>Request data portability where technically feasible</li>
                  <li>Withdraw consent for optional processing at any time</li>
                </ul>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">7. Account Deletion Instructions</h2>
                <p className="mb-2">You can request account deletion from within the app:</p>
                <p className="font-medium">Profile -&gt; Settings -&gt; Danger Zone -&gt; Delete Account</p>
                <p className="mt-2">
                  After deletion, your account access is removed and personal data is deleted or anonymized,
                  except where retention is required for legal, tax, fraud-prevention, or regulatory reasons.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">8. Cookies and Similar Technologies</h2>
                <p className="mb-2">Our website may use cookies and related technologies to:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Maintain login sessions and core functionality</li>
                  <li>Remember user preferences</li>
                  <li>Measure performance and improve usability</li>
                  <li>Protect platform security and prevent abuse</li>
                </ul>
                <p className="mt-2">You can manage cookie settings through your browser controls.</p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">9. Security Measures</h2>
                <p className="mb-2">We implement administrative, technical, and organizational safeguards, such as:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Encryption in transit and, where appropriate, at rest</li>
                  <li>Access controls and least-privilege permissions</li>
                  <li>Authentication security controls</li>
                  <li>Monitoring and incident response procedures</li>
                </ul>
                <p className="mt-2">
                  No system can guarantee absolute security, but we continuously work to protect your data.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">10. Children&apos;s Privacy (13+)</h2>
                <p>
                  MyPlug is intended for users aged 13 and above. We do not knowingly collect personal data
                  from children under 13 without appropriate authorization. If we learn that data from a child
                  under 13 was collected without authorization, we will take steps to delete it.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">11. Changes to This Policy</h2>
                <p>
                  We may update this Privacy Policy from time to time. Material updates will be posted on
                  this page with a revised effective date. Continued use of the Service after updates means
                  you accept the revised policy.
                </p>
              </section>

              <section>
                <h2 className="font-semibold text-base mb-2">12. Contact Us</h2>
                <p>If you have privacy questions, requests, or complaints, contact us at:</p>
                <p className="mt-2 font-medium">support@myplug.co.ke</p>
              </section>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
