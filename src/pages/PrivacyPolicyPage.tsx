// @ts-nocheck
import { useEffect, useState } from 'react';
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { Link } from "react-router-dom";
import { Loader2, Download, FileText } from 'lucide-react';
import { getActiveDocument, getDocumentUrl } from "@/services/legalDocumentService";

export default function PrivacyPolicyPage() {
  useSEO({
    title: PAGE_SEO.privacyPolicy.title,
    description: PAGE_SEO.privacyPolicy.description,
    keywords: PAGE_SEO.privacyPolicy.keywords,
    url: "https://www.myplug.co.ke/privacy-policy",
  });

  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState<string | null>(null);
  const [docDetails, setDocDetails] = useState<{ title: string; version: string; date?: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      setLoading(true);
      const doc = await getActiveDocument('privacy');
      if (doc) {
        const signedUrl = await getDocumentUrl(doc.file_path);
        if (isMounted) {
          setUrl(signedUrl);
          setDocDetails({
            title: doc.title || 'Privacy Policy',
            version: doc.version || '1.0',
            date: doc.published_at ? new Date(doc.published_at).toLocaleDateString() : undefined
          });
        }
      }
      if (isMounted) setLoading(false);
    })();
    return () => { isMounted = false; };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-sm text-gray-500 mb-5 flex items-center justify-between">
            <div>
              <Link to="/" className="hover:text-primary">
                Home
              </Link>
              <span className="mx-2">/</span>
              <span className="text-gray-800 dark:text-gray-200 font-medium">Privacy Policy</span>
            </div>
            
            {url && (
              <Button asChild variant="outline" size="sm" className="gap-2">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <Download className="h-4 w-4" /> Download PDF
                </a>
              </Button>
            )}
          </div>

          <Card className="overflow-hidden shadow-sm">
            <CardHeader className="border-b bg-white dark:bg-slate-800">
              <CardTitle className="text-2xl font-bold flex items-center gap-2">
                <FileText className="w-6 h-6 text-orange-600" />
                {docDetails?.title || 'MyPlug Privacy Policy'}
              </CardTitle>
              {docDetails?.version && (
                <p className="text-xs text-gray-500">
                  Version {docDetails.version} {docDetails.date ? `• Effective ${docDetails.date}` : ''}
                </p>
              )}
            </CardHeader>

            <CardContent className="p-0 min-h-[650px] bg-slate-100 dark:bg-slate-950">
              {loading ? (
                <div className="flex h-[600px] items-center justify-center text-slate-500 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
                  <span className="text-sm font-medium">Loading official policy document…</span>
                </div>
              ) : url ? (
                <iframe
                  src={`${url}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`}
                  title={docDetails?.title || 'Privacy Policy'}
                  className="w-full h-[750px] border-0"
                />
              ) : (
                <div className="p-12 text-center text-slate-500 space-y-3">
                  <FileText className="w-12 h-12 text-slate-300 mx-auto" />
                  <h3 className="text-lg font-semibold text-slate-700">Official Policy Updating</h3>
                  <p className="text-sm max-w-md mx-auto">
                    The latest privacy policy document is currently being uploaded. Please check back shortly or contact <span className="font-medium text-orange-600">support@myplug.co.ke</span> for assistance.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
