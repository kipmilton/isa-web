import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { Link } from "react-router-dom";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app";

export default function AppSupportPage() {
  useSEO({
    title: PAGE_SEO.appSupport.title,
    description: PAGE_SEO.appSupport.description,
    keywords: PAGE_SEO.appSupport.keywords,
    url: "https://www.myplug.co.ke/app-support",
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-sm text-gray-500 mb-5">
            <Link to="/" className="hover:text-primary">
              Home
            </Link>
            <span className="mx-2">/</span>
            <span className="text-gray-800 dark:text-gray-200">App Support</span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-3xl md:text-4xl">MyPlug App Support</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-2">
                Official support for MyPlug mobile app users, including account access, orders, privacy, deletion, and customer service.
              </p>
            </CardHeader>

            <CardContent className="space-y-8 text-gray-700 dark:text-gray-200 leading-7">
              <section className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h2 className="text-xl font-semibold">Contact MyPlug support</h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    We help with login issues, account settings, order questions, payments, returns, delivery updates, privacy requests, and app troubleshooting.
                  </p>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <a
                      href="mailto:support@myplug.co.ke"
                      className="inline-flex w-full justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
                    >
                      support@myplug.co.ke
                    </a>
                    <a
                      href="tel:+254702784039"
                      className="inline-flex w-full justify-center rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:border-slate-400 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-gray-100"
                    >
                      +254 702 784 039
                    </a>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h2 className="text-xl font-semibold">Download the Android app</h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    MyPlug is available on Google Play. iPhone users can use this support page while the iOS app review is in progress.
                  </p>
                  <a
                    href={PLAY_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex w-full justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:w-auto"
                  >
                    Open Google Play Store
                  </a>
                </div>
              </section>

              <section className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="font-semibold">Orders & delivery</h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    View your orders in the app or website under My Orders. Contact support with your order number for delivery status, payment confirmation, or return help.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="font-semibold">Payments & refunds</h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    MyPlug supports secure checkout through PesaPal and PayPal. Refund and return requests are reviewed according to our return policy and order status.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="font-semibold">Privacy & safety</h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    We protect customer data and only use account information to provide shopping, delivery, payment, and support services.
                  </p>
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <h2 className="text-xl font-semibold">Account deletion and privacy requests</h2>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  You can request account deletion from the app account settings where available, or by emailing support@myplug.co.ke from the email address linked to your MyPlug account. Account deletion removes your profile data, saved preferences, wishlist, and account access, while some transaction records may be retained where required for legal, tax, fraud prevention, payment, or dispute-resolution obligations.
                </p>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  For details about data collection, retention, cookies, and your privacy rights, read our{" "}
                  <Link to="/privacy-policy" className="font-semibold text-primary hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </section>

              <section className="space-y-6">
                <h2 className="text-2xl font-semibold">Frequently asked questions</h2>

                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I reset my password?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Use the app login screen and tap Forgot password, or sign in on the website and follow the password reset prompts sent to your email.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I delete my account?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Open Settings, go to Account, then choose Delete Account where available. If you cannot access the app, email support@myplug.co.ke and include the phone number or email linked to the account.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I get help with an order?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Go to My Orders and share the order number with support. We can help with payment confirmation, delivery tracking, damaged items, missing items, and return eligibility.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I contact support?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Email <a href="mailto:support@myplug.co.ke" className="font-medium text-primary hover:underline">support@myplug.co.ke</a>, call <a href="tel:+254702784039" className="font-medium text-primary hover:underline">+254 702 784 039</a>, or use the in-app support center.
                    </p>
                  </div>
                </div>
              </section>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
