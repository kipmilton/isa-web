// @ts-nocheck
import { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useConfetti } from "@/contexts/ConfettiContext";
import { supabase } from "@/integrations/supabase/client";
import LocationSelect from "@/components/auth/LocationSelect";
import {
  saveFormCache, getFormCache, clearFormCache,
  hasCachedDraft, getCacheInfo, OnboardingFormData,
} from "@/utils/onboardingCache";
import {
  Upload, CheckCircle2, ShieldCheck, Building2,
  ArrowRight, ArrowLeft, Loader2, AlertCircle, ImageIcon, Sparkles,
} from "lucide-react";
import imageCompression from "browser-image-compression";
import { TurnstileComponent } from "@/components/ui/turnstile";
import VendorAgreementSignDialog from "@/components/legal/VendorAgreementSignDialog";
import { needsAcceptance } from "@/services/legalDocumentService";

interface Props {
  userId: string;
  onComplete: () => void;
  onProgressChange?: (progress: number) => void;
}

// Declared at module scope so their component identity is stable across
// renders. Previously these lived inside VendorApplicationForm, which caused
// every keystroke to remount inputs (losing focus & scroll position).
const Section = ({ icon: Icon, title, subtitle, children }: any) => (
  <div className="space-y-5">
    <div className="flex items-start gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500/10 text-orange-600">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>
    </div>
    {children}
  </div>
);

const Field = ({ label, hint, children }: any) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-medium text-gray-700">{label}</Label>
    {children}
    {hint && <p className="text-xs text-gray-400">{hint}</p>}
  </div>
);

const ALLOWED = ["image/jpeg", "image/png", "application/pdf"];
const MAX_FILE = 10 * 1024 * 1024;

const emptyForm: OnboardingFormData = {
  accountType: "",
  heardAboutUs: "",
  otherHeardAboutUs: "",
  businessName: "",
  brandName: "",
  logo: null,
  email: "",
  phone: "",
  businessType: "",
  otherBusinessType: "",
  description: "",
  websiteUrl: "",
  location: { county: "", constituency: "", ward: "" },
  documents: {
    idCard: null, businessCert: null, pinCert: null,
    bankName: "", accountNumber: "", accountHolderName: "",
  },
  supportRequest: { phone: "", message: "" },
};

const VendorApplicationForm = ({ userId, onComplete, onProgressChange }: Props) => {
  const { toast } = useToast();
  const { triggerConfetti } = useConfetti();

  const [draftReady, setDraftReady] = useState(false);
  const [prefillError, setPrefillError] = useState<string | null>(null);
  const draftSave = useRef<Promise<unknown>>(Promise.resolve());
  const submitting = useRef(false);
  const [page, setPage] = useState<1 | 2>(1);
  const [formData, setFormData] = useState<OnboardingFormData>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [showRestore, setShowRestore] = useState(false);
  const [prefilled, setPrefilled] = useState<Record<string, boolean>>({});
  const [fileErrors, setFileErrors] = useState({ idCard: "", businessCert: "", pinCert: "" });
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [checkingAgreement, setCheckingAgreement] = useState(false);


  // ------------------------------------------------------------------ Prefill
  useEffect(() => {
    (async () => {
      const hasLocal = hasCachedDraft(userId);
      if (hasLocal) setShowRestore(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const [{ data: profile, error: profileError }, { data: draftRow, error: draftError }] = await Promise.all([
          supabase
            .from("profiles")
            .select("email, phone_number, brand_name, company, county, business_type, logo_url")
            .eq("id", userId).single(),
          supabase
            .from("vendor_application_steps")
            .select("step_data, updated_at")
            .eq("user_id", userId).eq("step_name", "draft").maybeSingle(),
        ]);

        if (profileError) throw profileError;
        if (draftError) throw draftError;

        // If no local cache, hydrate from server draft (cross-device continuity)
        if (!hasLocal && draftRow?.step_data) {
          const d: any = draftRow.step_data;
          setFormData(prev => ({
            ...prev,
            ...d,
            logo: null,
            documents: {
              ...prev.documents,
              ...(d.documents || {}),
              idCard: null, businessCert: null, pinCert: null,
            },
            location: { ...prev.location, ...(d.location || {}) },
          }));
          if (d.currentStep === 2) setPage(2);
          if (draftRow.updated_at) setLastSavedAt(draftRow.updated_at);
        }

        if (!profile) return;
        setFormData(prev => ({
          ...prev,
          email: prev.email || profile.email || user?.email || "",
          phone: prev.phone || profile.phone_number || "",
          brandName: prev.brandName || profile.brand_name || "",
          businessName: prev.businessName || profile.company || profile.brand_name || "",
          businessType: prev.businessType || profile.business_type || "",
          location: { ...prev.location, county: prev.location.county || profile.county || "" },
        }));
        setPrefilled({
          email: !!profile.email, phone: !!profile.phone_number,
          brandName: !!profile.brand_name, county: !!profile.county,
        });
      } catch (e) { console.warn("Prefill failed", e); setPrefillError("Could not load your saved application. Please reload to try again."); }
      finally { setDraftReady(true); }
    })();
  }, [userId]);

  // Debounced autosave — writes to local cache + server draft after typing settles.
  useEffect(() => {
    const hasContent = formData.businessName || formData.brandName || formData.email || formData.phone;
    if (!hasContent || !draftReady || prefillError || showRestore || loading || submitting.current) return;
    setLastSavedAt(null);
    const t = setTimeout(() => {
      // Server draft (text fields only — files remain local until submit)
      const { logo, documents, ...rest } = formData;
      const { idCard, businessCert, pinCert, ...docText } = (documents || {}) as any;
      draftSave.current = draftSave.current.then(async () => {
        const localSaved = await saveFormCache(userId, { ...formData, currentStep: page });
        const { error } = await supabase.from("vendor_application_steps").upsert({
          user_id: userId,
          step_name: "draft",
          step_data: { ...rest, documents: docText, currentStep: page },
          is_completed: false,
        }, { onConflict: "user_id,step_name" });
        if (!error && localSaved) setLastSavedAt(new Date().toISOString());
        else console.warn("Draft save failed", error || "Local draft could not be saved");
      }).catch(error => console.warn("Draft save failed", error));
    }, 1500);
    return () => clearTimeout(t);
  }, [formData, page, userId, draftReady, prefillError, showRestore, loading]);


  // ------------------------------------------------------------------ Progress
  const progress = useMemo(() => {
    const req = [
      formData.accountType, formData.businessName, formData.brandName,
      formData.email, formData.phone, formData.location.county,
      formData.businessType, formData.description,
      formData.documents.idCard, formData.documents.bankName,
      formData.documents.accountNumber, formData.documents.accountHolderName,
    ];
    const done = req.filter(Boolean).length;
    return Math.round((done / req.length) * 100);
  }, [formData]);
  useEffect(() => { onProgressChange?.(progress); }, [progress, onProgressChange]);

  // ------------------------------------------------------------------ Helpers
  const update = (patch: Partial<OnboardingFormData>) =>
    setFormData(prev => ({ ...prev, ...patch }));
  const updateDocs = (patch: Partial<OnboardingFormData["documents"]>) =>
    setFormData(prev => ({ ...prev, documents: { ...prev.documents, ...patch } }));

  const validateFile = (f: File) => {
    if (!ALLOWED.includes(f.type)) return "Only JPG, PNG, and PDF files are allowed.";
    if (f.size > MAX_FILE) return "File must be under 10MB.";
    return "";
  };

  const handleDoc = async (field: "idCard" | "businessCert" | "pinCert", file: File | null) => {
    if (!file) { updateDocs({ [field]: null } as any); setFileErrors(e => ({ ...e, [field]: "" })); return; }
    let err = validateFile(file);
    if (!err && file.type.startsWith("image/")) {
      try { file = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1400, useWebWorker: true }); }
      catch { err = "Image compression failed. Try another file."; }
    }
    setFileErrors(e => ({ ...e, [field]: err }));
    updateDocs({ [field]: err ? null : file } as any);
  };

  const handleLogo = async (file: File | null) => {
    if (!file) return update({ logo: null });
    try {
      const c = await imageCompression(file, { maxSizeMB: 0.4, maxWidthOrHeight: 640, useWebWorker: true });
      update({ logo: c });
    } catch { update({ logo: file }); }
  };

  const uploadFile = async (file: File, path: string) => {
    const ext = file.name.split(".").pop();
    const key = `${path}.${ext}`;
    const { error } = await supabase.storage.from("product-images")
      .upload(key, file, { cacheControl: "3600", upsert: true });
    if (error) throw error;
    return supabase.storage.from("product-images").getPublicUrl(key).data.publicUrl;
  };

  // ------------------------------------------------------------------ Validation gates
  const page1Valid =
    formData.accountType && formData.businessName && formData.brandName &&
    formData.email && formData.phone && formData.location.county &&
    formData.businessType && (formData.businessType !== "other" || formData.otherBusinessType.trim()) && formData.description;

  const page2Valid =
    !!formData.documents.idCard && !fileErrors.idCard &&
    !fileErrors.businessCert && !fileErrors.pinCert &&
    formData.documents.bankName && formData.documents.accountNumber && formData.documents.accountHolderName;

  const captchaRequired =
    (import.meta.env.VITE_ENABLE_TURNSTILE === "true" && !!import.meta.env.VITE_TURNSTILE_SITE_KEY);

  // -------------------------------------------------- Vendor Agreement gate
  // Vendors must review and e-sign the latest Vendor Agreement before the
  // application is submitted.
  const handleSubmitClick = async () => {
    if (captchaRequired && !captchaToken) {
      toast({ title: "Verification required", description: "Please complete the captcha.", variant: "destructive" });
      return;
    }
    setCheckingAgreement(true);
    try {
      const { required } = await needsAcceptance(userId, "vendor_agreement");
      if (required) { setSignOpen(true); return; }
    } catch (e) {
      toast({ title: "Could not verify vendor agreement", description: "Please try again before submitting.", variant: "destructive" });
      return;
    }
    finally { setCheckingAgreement(false); }
    submit();
  };

  // ------------------------------------------------------------------ Submit
  const submit = async () => {
    if (submitting.current) return;
    if (!page1Valid || !page2Valid) {
      toast({ title: "Complete all required fields", variant: "destructive" });
      return;
    }
    if (captchaRequired && !captchaToken) {
      toast({ title: "Verification required", description: "Please complete the captcha.", variant: "destructive" });
      return;
    }

    submitting.current = true;
    setLoading(true);
    try {
      await draftSave.current;
      await saveFormCache(userId, { ...formData, currentStep: page });
      let logoUrl: string | null = null;
      const docUrls: Record<string, string> = {};

      if (formData.logo) {
        try { logoUrl = await uploadFile(formData.logo, `vendor-logos/${userId}/logo-${Date.now()}`); }
        catch { throw new Error("Logo upload failed. Your application has not been submitted; please retry."); }
      }
      if (formData.documents.idCard)
        try { docUrls.idCard = await uploadFile(formData.documents.idCard, `vendor-documents/${userId}/id-card`); }
        catch { throw new Error("ID upload failed. Your application has not been submitted; please retry."); }
      if (formData.documents.businessCert)
        try { docUrls.businessCert = await uploadFile(formData.documents.businessCert, `vendor-documents/${userId}/business-cert`); }
        catch { throw new Error("Business cert upload failed. Your application has not been submitted; please retry."); }
      if (formData.documents.pinCert)
        try { docUrls.pinCert = await uploadFile(formData.documents.pinCert, `vendor-documents/${userId}/pin-cert`); }
        catch { throw new Error("PIN cert upload failed. Your application has not been submitted; please retry."); }

      const profileUpdate: Record<string, any> = {
        company: formData.businessName,
        brand_name: formData.brandName,
        business_type: formData.businessType === "other" ? formData.otherBusinessType : formData.businessType,
        phone_number: formData.phone,
        county: formData.location.county,
        constituency: null,
        ward: null,
        user_type: "vendor",
        status: "pending",
        location: formData.location.county,
        onboarding_step: 2,
      };
      if (logoUrl) profileUpdate.logo_url = logoUrl;

      const { error: pErr } = await supabase.from("profiles").update(profileUpdate).eq("id", userId).select("id").single();
      if (pErr) throw pErr;

      const { error: sErr } = await supabase.from("vendor_application_steps").upsert({
        user_id: userId,
        step_name: "application_form",
        step_data: {
          ...formData,
          logo: undefined,
          logoUrl,
          captcha_token: captchaToken || null,
          documents: {
            ...docUrls,
            bankName: formData.documents.bankName,
            accountNumber: formData.documents.accountNumber,
            accountHolderName: formData.documents.accountHolderName,
          },
        },
        is_completed: true,
        completed_at: new Date().toISOString(),
      }, { onConflict: "user_id,step_name" });
      if (sErr) throw sErr;

      triggerConfetti({
        duration: 3500, particleCount: 140,
        colors: ["#F97316", "#FB923C", "#FDBA74", "#FED7AA", "#FFFFFF"],
      });

      await clearFormCache();
      await supabase.from("vendor_application_steps")
        .delete().eq("user_id", userId).eq("step_name", "draft");
      toast({
        title: "Application submitted 🎉",
        description: "Our team will review it shortly.",
      });
      onComplete();
    } catch (e: any) {
      console.error(e);
      toast({ title: "Submission failed", description: e?.message || "Please try again.", variant: "destructive" });
    } finally { submitting.current = false; setLoading(false); }
  };

  // ------------------------------------------------------------------ Render

  if (prefillError) return <div role="alert" className="p-8 text-center space-y-4"><p>{prefillError}</p><Button onClick={() => window.location.reload()}>Reload application</Button></div>;
  if (!draftReady) return <div role="status" className="p-8 text-center">Loading your application...</div>;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Restore Draft */}
      <Dialog open={showRestore} onOpenChange={setShowRestore}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-orange-500" /> Continue where you left off?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            We saved your progress automatically. Restore it or start fresh.
          </p>
          {getCacheInfo().lastSaved && (
            <p className="text-xs text-gray-400">
              Last saved {new Date(getCacheInfo().lastSaved!).toLocaleString()}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={async () => { await clearFormCache(); setShowRestore(false); }}>
              Start fresh
            </Button>
            <Button className="bg-orange-500 hover:bg-orange-600" onClick={async () => {
              const cached = await getFormCache(userId);
              if (cached) { setFormData(cached); setPage((cached.currentStep as 1 | 2) === 2 ? 2 : 1); }
              setShowRestore(false);
            }}>
              Resume
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/myplug-logo.png" alt="MyPlug" className="h-9 w-9 rounded-lg object-contain" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-orange-600">
              Vendor onboarding
            </p>
            <h1 className="text-xl font-semibold text-gray-900">
              {page === 1 ? "Tell us about your brand" : "Verification & payout"}
            </h1>
          </div>
        </div>
        {lastSavedAt && (
          <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:flex">
            <CheckCircle2 className="h-3.5 w-3.5" /> Saved
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
          <span>Step {page} of 2</span>
          <span>{progress}% complete</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-600 transition-all duration-500"
            style={{ width: `${page === 1 ? Math.min(50, progress) : Math.max(50, progress)}%` }}
          />
        </div>
      </div>

      <Card className="border-gray-100 shadow-sm">
        <CardContent className="p-6 sm:p-8">
          {page === 1 && (
            <div className="space-y-8">
              <Section
                icon={Building2}
                title="Your business"
                subtitle="Prefilled from your account where possible."
              >
                <div>
                  <Label className="mb-2 block text-sm font-medium text-gray-700">Account type</Label>
                  <RadioGroup
                    value={formData.accountType}
                    onValueChange={v => update({ accountType: v })}
                    className="grid gap-3 sm:grid-cols-2"
                  >
                    {[
                      { v: "individual", t: "Individual", d: "Personal seller" },
                      { v: "corporate", t: "Corporate", d: "Registered business" },
                    ].map(o => (
                      <label
                        key={o.v}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition
                          ${formData.accountType === o.v
                            ? "border-orange-500 bg-orange-50 ring-1 ring-orange-500"
                            : "border-gray-200 hover:border-orange-200"}`}
                      >
                        <RadioGroupItem value={o.v} id={o.v} className="text-orange-500" />
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{o.t}</div>
                          <div className="text-xs text-gray-500">{o.d}</div>
                        </div>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Business name">
                    <Input value={formData.businessName}
                      onChange={e => update({ businessName: e.target.value })}
                      placeholder="Registered/trading name" />
                  </Field>
                  <Field label="Brand name" hint={prefilled.brandName ? "From your account" : undefined}>
                    <Input value={formData.brandName}
                      onChange={e => update({ brandName: e.target.value })}
                      placeholder="Shown to shoppers" />
                  </Field>
                </div>

                <Field label="Brand logo" hint="Optional. Shown next to your name on products.">
                  <div className="flex items-center gap-3">
                    <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border bg-white">
                      {formData.logo ? (
                        <img src={URL.createObjectURL(formData.logo)} alt="logo" className="h-full w-full object-contain p-1" />
                      ) : <ImageIcon className="h-5 w-5 text-gray-300" />}
                    </div>
                    <Input type="file" accept="image/png,image/jpeg,image/webp"
                      onChange={e => handleLogo(e.target.files?.[0] || null)} />
                  </div>
                </Field>
              </Section>

              <Section icon={Sparkles} title="Contact & category" subtitle="How buyers reach you and what you sell.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Email" hint={prefilled.email ? "From your account" : undefined}>
                    <Input type="email" value={formData.email}
                      onChange={e => update({ email: e.target.value })} placeholder="you@example.com" />
                  </Field>
                  <Field label="Phone" hint={prefilled.phone ? "From your account" : undefined}>
                    <Input value={formData.phone}
                      onChange={e => update({ phone: e.target.value })} placeholder="+254 700 000 000" />
                  </Field>
                </div>

                <Field label="County" hint={prefilled.county ? "From your account. Update if it changed." : undefined}>
                  <LocationSelect
                    onLocationChange={(county) => update({ location: { county, constituency: "", ward: "" } })}
                    required
                    initialLocation={{ county: formData.location.county }}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Industry">
                    <Select value={formData.businessType} onValueChange={v => update({ businessType: v })}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {[
                          ["electronics", "Electronics"],
                          ["fashion", "Fashion & Clothing"],
                          ["swimwear", "Swimwear"],
                          ["home", "Home & Garden"],
                          ["sports", "Sports & Outdoors"],
                          ["books", "Books"],
                          ["books_media", "Books & Media"],
                          ["toys", "Toys & Games"],
                          ["health", "Health & Wellness"],
                          ["baby_kids", "Baby & Kids"],
                          ["pet_supplies", "Pet Supplies"],
                          ["beauty", "Beauty & Personal Care"],
                          ["tools_home_improvement", "Tools & Home Improvement"],
                          ["automotive", "Automotive"],
                          ["travel_luggage", "Travel & Luggage"],
                          ["food", "Food & Beverage"],
                          ["groceries", "Groceries"],
                          ["office_industrial", "Office & Industrial"],
                          ["alcoholic_beverages", "Alcoholic Beverages"],
                          ["other", "Other"],
                        ].map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Website / social (optional)">
                    <Input value={formData.websiteUrl}
                      onChange={e => update({ websiteUrl: e.target.value })}
                      placeholder="https://instagram.com/yourbrand" />
                  </Field>
                </div>

                {formData.businessType === "other" && (
                  <Field label="Specify industry">
                    <Input value={formData.otherBusinessType}
                      onChange={e => update({ otherBusinessType: e.target.value })} />
                  </Field>
                )}

                <Field label="Short description" hint="A couple sentences about what you sell.">
                  <Textarea rows={3} value={formData.description}
                    onChange={e => update({ description: e.target.value })}
                    placeholder="e.g. Handmade leather bags, made in Nairobi." />
                </Field>

                <Field label="How did you hear about us? (optional)">
                  <Select value={formData.heardAboutUs} onValueChange={v => update({ heardAboutUs: v })}>
                    <SelectTrigger><SelectValue placeholder="Select an option" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="isa_contact">Contacted by MyPlug</SelectItem>
                      <SelectItem value="tiktok">TikTok</SelectItem>
                      <SelectItem value="instagram">Instagram</SelectItem>
                      <SelectItem value="facebook">Facebook</SelectItem>
                      <SelectItem value="friend_referral">Friend referral</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                {formData.heardAboutUs === "other" && (
                  <Field label="Where did you hear about us?">
                    <Input value={formData.otherHeardAboutUs} onChange={e => update({ otherHeardAboutUs: e.target.value })} />
                  </Field>
                )}
              </Section>
            </div>
          )}

          {page === 2 && (
            <div className="space-y-8">
              <Section
                icon={ShieldCheck}
                title="Verify your identity"
                subtitle="Kept private. Only used to verify your account."
              >
                <FileDropzone
                  label="National ID or Passport"
                  file={formData.documents.idCard}
                  error={fileErrors.idCard}
                  required
                  onChange={f => handleDoc("idCard", f)}
                />
                {formData.accountType === "corporate" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FileDropzone
                      label="Certificate of Incorporation"
                      file={formData.documents.businessCert}
                      error={fileErrors.businessCert}
                      onChange={f => handleDoc("businessCert", f)}
                    />
                    <FileDropzone
                      label="PIN / VAT Certificate"
                      file={formData.documents.pinCert}
                      error={fileErrors.pinCert}
                      onChange={f => handleDoc("pinCert", f)}
                    />
                  </div>
                )}
              </Section>

              <Section
                icon={Building2}
                title="Payout account"
                subtitle="Where your sales will be deposited automatically."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bank name">
                    <Input value={formData.documents.bankName}
                      onChange={e => updateDocs({ bankName: e.target.value })}
                      placeholder="e.g. Equity, KCB" />
                  </Field>
                  <Field label="Account number">
                    <Input value={formData.documents.accountNumber}
                      onChange={e => updateDocs({ accountNumber: e.target.value })} />
                  </Field>
                </div>
                <Field label="Account holder name">
                  <Input value={formData.documents.accountHolderName}
                    onChange={e => updateDocs({ accountHolderName: e.target.value })}
                    placeholder="Exactly as on the account" />
                </Field>
              </Section>

              {captchaRequired && (
                <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-4">
                  <Label className="mb-2 block text-sm font-medium text-gray-700">Security check</Label>
                  <TurnstileComponent
                    onVerify={t => setCaptchaToken(t)}
                    onError={() => { setCaptchaToken(null); toast({ title: "Captcha error", variant: "destructive" }); }}
                  />
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50/60 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
                <p className="text-sm text-orange-900">
                  Your documents are encrypted and only shared with our verification team.
                  Approval typically takes 1–2 business days.
                </p>
              </div>
            </div>
          )}

          {/* Nav */}
          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Button variant="ghost"
              onClick={() => setPage(1)}
              disabled={page === 1 || loading || checkingAgreement}
              className="text-gray-600 hover:text-gray-900">
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
            </Button>

            {page === 1 ? (
              <Button
                onClick={() => setPage(2)}
                disabled={!page1Valid}
                className="h-11 gap-2 bg-orange-500 px-6 font-semibold text-white hover:bg-orange-600"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmitClick}
                disabled={!page1Valid || !page2Valid || loading || checkingAgreement}
                className="h-11 gap-2 bg-orange-500 px-6 font-semibold text-white hover:bg-orange-600"
              >
                {loading || checkingAgreement
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> {loading ? 'Submitting…' : 'Please wait…'}</>
                  : <>Review agreement &amp; submit</>}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <VendorAgreementSignDialog
        open={signOpen}
        onOpenChange={setSignOpen}
        userId={userId}
        email={formData.email}
        fullNameHint={`${formData.firstName || ''} ${formData.lastName || ''}`.trim()}
        onSigned={() => { setSignOpen(false); submit(); }}
      />


      <p className="mt-4 text-center text-xs text-gray-400">
        Your draft saves automatically. Uploaded documents stay on this device until you submit.
      </p>
    </div>
  );
};

// ---------------------------------------------------------------- File dropzone
const FileDropzone = ({
  label, file, error, required, onChange,
}: { label: string; file: File | null; error?: string; required?: boolean; onChange: (f: File | null) => void; }) => (
  <div>
    <Label className="mb-1.5 block text-sm font-medium text-gray-700">
      {label} {required && <span className="text-orange-500">*</span>}
    </Label>
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-4 transition
      ${file ? "border-orange-300 bg-orange-50/40" : "border-gray-200 bg-gray-50/40 hover:border-orange-200 hover:bg-orange-50/30"}`}>
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-orange-500 shadow-sm">
        {file ? <CheckCircle2 className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-gray-900">
          {file ? file.name : "Click to upload"}
        </div>
        <div className="text-xs text-gray-500">
          {file ? `${(file.size / 1024).toFixed(0)} KB` : "PNG, JPG or PDF · up to 10MB"}
        </div>
      </div>
      <input
        type="file"
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={e => onChange(e.target.files?.[0] || null)}
      />
    </label>
    {error && (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
        <AlertCircle className="h-3.5 w-3.5" /> {error}
      </div>
    )}
  </div>
);

export default VendorApplicationForm;
