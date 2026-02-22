import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyPolicyPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md shadow-lg border-b border-orange-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => navigate(-1)}
                className="text-gray-600 hover:text-gray-800"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-xl font-bold text-orange-600">Privacy Policy</h1>
                <p className="text-sm text-gray-500">MyPlug Technologies Limited</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Privacy Policy & Data Protection</CardTitle>
            <p className="text-sm text-gray-500 mt-2">
              Last Updated: February 22, 2026 | Effective Date: January 1, 2026
            </p>
          </CardHeader>
          <CardContent className="space-y-8 prose prose-sm max-w-none">
            <section>
              <h2 className="text-2xl font-bold text-gray-900">Why We Collect Your Data</h2>
              <div className="space-y-4 mt-4">
                <div>
                  <h3 className="font-semibold text-lg text-gray-800">
                    👗 Gender & Age
                  </h3>
                  <p className="text-gray-700">
                    We collect your gender and age to recommend specialized products suited to your
                    preferences and needs. This helps us personalize your shopping experience and suggest
                    items that are more likely to interest you.
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-lg text-gray-800">
                    📍 Location (County, Constituency, Ward)
                  </h3>
                  <p className="text-gray-700">
                    Your location data is essential for calculating delivery fees accurately and ensuring
                    we serve your area. We use this information to determine shipping costs, delivery
                    timeframes, and service availability in your region.
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-lg text-gray-800">
                    📧 Email & Phone
                  </h3>
                  <p className="text-gray-700">
                    Your email and phone number are used for:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2">
                    <li>Order confirmations and shipping updates</li>
                    <li>Customer support and issue resolution</li>
                    <li>Important communications about your purchases</li>
                    <li>Account security and verification</li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold text-lg text-gray-800">
                    📋 Order History
                  </h3>
                  <p className="text-gray-700">
                    We maintain your order history to:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2">
                    <li>Provide you with purchase records</li>
                    <li>Enable returns and exchanges</li>
                    <li>Improve our services based on your preferences</li>
                    <li>Comply with legal and tax requirements</li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">Your Privacy Rights</h2>
              <div className="space-y-4 mt-4">
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    ✓ Right to Access and View
                  </h3>
                  <p className="text-gray-700">
                    You have the right to view and access all your personal information anytime through
                    your account settings or by requesting it from us.
                  </p>
                </div>

                <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    ✏️ Right to Edit and Correct
                  </h3>
                  <p className="text-gray-700">
                    You can edit your personal information at any time, including:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2">
                    <li>Name, email, and phone number</li>
                    <li>Date of birth and gender</li>
                    <li>Location (county, constituency, ward)</li>
                  </ul>
                </div>

                <div className="bg-purple-50 border border-purple-200 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    📥 Right to Data Portability
                  </h3>
                  <p className="text-gray-700">
                    You can request a copy of your data in a readable format (JSON or PDF) that you can
                    download and transfer to another service.
                  </p>
                </div>

                <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    🗑️ Right to Delete Your Account
                  </h3>
                  <p className="text-gray-700">
                    You can permanently delete your account and have your login credentials removed. Your
                    order history will be retained (anonymized) for business records and legal compliance,
                    but you will not be able to log in.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">Data Deletion & Retention</h2>
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg space-y-3 mt-4">
                <p className="text-gray-700">
                  <strong>When you delete your account:</strong>
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2">
                  <li>
                    <strong>Deleted:</strong> Your authentication credentials, name, email, phone, and
                    date of birth will be permanently removed
                  </li>
                  <li>
                    <strong>Retained (Anonymized):</strong> Your order history will be kept for 7 years
                    for business records and regulatory compliance
                  </li>
                  <li>
                    <strong>Retained for Analytics:</strong> Your gender and region data (county,
                    constituency, ward) will be kept for analytics and service improvement
                  </li>
                  <li>
                    <strong>Reconnection:</strong> You can sign up again anytime with a new account using
                    the same or different email
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">Compliance & Legal Basis</h2>
              <div className="space-y-4 mt-4">
                <p className="text-gray-700">
                  MyPlug Technologies Limited is committed to complying with:
                </p>
                <ul className="space-y-2 text-gray-700">
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 font-bold">✓</span>
                    <span>
                      <strong>GDPR (General Data Protection Regulation)</strong> - European data protection
                      standards
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 font-bold">✓</span>
                    <span>
                      <strong>POPIA (Protection of Personal Information Act)</strong> - South African
                      data protection law
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-500 font-bold">✓</span>
                    <span>
                      <strong>Kenya Data Protection Act, 2019</strong> - Kenyan data protection
                      requirements
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">How to Exercise Your Rights</h2>
              <div className="bg-blue-50 p-4 rounded-lg space-y-3 mt-4">
                <p className="text-gray-700">
                  You can exercise your privacy rights by:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-2">
                  <li>
                    <strong>View & Edit:</strong> Access the "My Data" section in your account settings
                  </li>
                  <li>
                    <strong>Download Your Data:</strong> Use the data export feature to download your
                    personal information
                  </li>
                  <li>
                    <strong>Delete Account:</strong> Visit the "Danger Zone" section under account
                    settings
                  </li>
                  <li>
                    <strong>Contact Us:</strong> Email privacy@myplug.co.ke for additional requests
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">Data Security</h2>
              <p className="text-gray-700 mt-4">
                We implement industry-standard security measures to protect your information:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 mt-2">
                <li>Encryption of data in transit and at rest</li>
                <li>Secure payment processing through certified providers</li>
                <li>Access controls and authentication systems</li>
                <li>Regular security audits and vulnerability assessments</li>
                <li>Employee training on data protection practices</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900">Contact Us</h2>
              <div className="bg-gray-50 p-4 rounded-lg space-y-2 mt-4 text-gray-700">
                <p>
                  <strong>For Privacy Inquiries:</strong>
                  <br />
                  Email: privacy@myplug.co.ke
                </p>
                <p>
                  <strong>For Support & General Inquiries:</strong>
                  <br />
                  Email: support@myplug.co.ke
                </p>
                <p>
                  <strong>Data Protection Officer:</strong>
                  <br />
                  Email: dpo@myplug.co.ke
                </p>
              </div>
            </section>

            <section>
              <div className="bg-orange-50 border-2 border-orange-200 p-4 rounded-lg">
                <p className="text-gray-800">
                  <strong>Welcome Message:</strong>
                  <br />
                  <span className="text-lg mt-2 block">
                    😢 <em>We're sad to see you go, but you're welcome back anytime!</em>
                  </span>
                </p>
              </div>
            </section>
          </CardContent>
        </Card>

        <div className="mt-8 text-center text-sm text-gray-600">
          <p>This Privacy Policy was last updated on February 22, 2026</p>
          <p className="mt-2">
            By using MyPlug, you acknowledge that you have read, understood, and agree to this Privacy
            Policy.
          </p>
        </div>
      </div>
    </div>
  );
}
