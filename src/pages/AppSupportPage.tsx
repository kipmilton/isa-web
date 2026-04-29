import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { Link } from "react-router-dom";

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
                Help with account access, support requests, and customer service for the MyPlug mobile app.
              </p>
            </CardHeader>

            <CardContent className="space-y-8 text-gray-700 dark:text-gray-200 leading-7">
              <section className="space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h2 className="text-xl font-semibold">Need app support?</h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    This page provides support and account help for MyPlug. If you have questions about
                    login, account settings, or getting the most from the app, start here.
                  </p>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <a
                      href="mailto:myplugafrica@gmail.com"
                      className="inline-flex w-full justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
                    >
                      myplugafrica@gmail.com
                    </a>
                    <a
                      href="tel:+254702784039"
                      className="inline-flex w-full justify-center rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:border-slate-400 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-gray-100"
                    >
                      Call +254 702 784 039
                    </a>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="text-lg font-semibold">Privacy & Support</h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    If you need information about how we handle your personal data, visit our{' '}
                    <Link to="/privacy-policy" className="font-semibold text-primary hover:underline">
                      Privacy Policy
                    </Link>
                    . For account-specific or app-related issues, contact MyPlug support directly.
                  </p>
                </div>
              </section>

              <section className="space-y-6">
                <h3 className="text-2xl font-semibold">Frequently asked questions</h3>

                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I reset my password?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Use the app’s login screen and tap <span className="font-medium">Forgot password</span> to start the password reset flow. Follow the instructions to receive a reset email or OTP and create a new password.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I delete my account?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Open Settings, go to Account, then choose <span className="font-medium">Delete Account</span>. Confirm by typing <span className="font-semibold">DELETE</span>. This removes your profile data, saved items, and signs you out.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <p className="font-semibold">How do I contact support?</p>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Contact support by email at <a href="mailto:myplugafrica@gmail.com" className="font-medium text-primary hover:underline">myplugafrica@gmail.com</a> or use the in-app support center to submit a ticket or start a live chat.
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
