import { useState, useRef, type FormEvent, type RefObject } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CreditCard,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ContactInquiryService } from "@/services/contactInquiryService";

interface VendorOnboardingSectionProps {
  sectionRef?: RefObject<HTMLElement>;
  onApply: () => void;
  onSignIn?: () => void;
}

const FOUNDING_PERKS = [
  "Priority placement in chat recommendations",
  "Founding vendor privileges & early access perks",
  "Sales and shopper insights dashboard",
  "Direct 1-on-1 onboarding support",
];

const CORE_BENEFITS = [
  {
    icon: MessageCircle,
    title: "High-intent buyers",
    description:
      "Get matched with shoppers actively asking for products like yours.",
  },
  {
    icon: CreditCard,
    title: "Reliable payouts",
    description:
      "Transparent commissions with payouts sent directly to your account.",
  },
  {
    icon: Store,
    title: "One simple storefront",
    description:
      "Upload products, manage inventory, and track orders from one dashboard.",
  },
];

const ONBOARDING_STEPS = [
  { num: "01", label: "Apply" },
  { num: "02", label: "Get verified" },
  { num: "03", label: "List products" },
  { num: "04", label: "Start selling" },
];

const VendorOnboardingSection = ({
  sectionRef,
  onApply,
  onSignIn,
}: VendorOnboardingSectionProps) => {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [contactError, setContactError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submittedInfo, setSubmittedInfo] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const handleToggleContact = (forceState?: boolean) => {
    setContactOpen((prev) => {
      const next = typeof forceState === "boolean" ? forceState : !prev;
      if (next && !contactSubmitted) {
        setTimeout(() => nameInputRef.current?.focus(), 200);
      }
      return next;
    });
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone) {
      setContactError("Please fill in your name, email, and phone number.");
      return;
    }

    setContactError("");
    setSubmitting(true);

    const { error } = await ContactInquiryService.submitInquiry({
      inquiry_type: "vendor",
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      message: message.trim() || undefined,
      source: "vendor_onboarding_section",
    });

    setSubmitting(false);

    if (error) {
      console.error("Failed to submit vendor inquiry:", error);
      setContactError(
        "Could not send your message right now. Please try again or call 0782009417."
      );
      toast.error("Failed to send message. Please try again.");
      return;
    }

    setSubmittedInfo({
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
    });
    setContactSubmitted(true);
    toast.success("Message received! Our vendor onboarding team will reach out shortly.");
  };

  const handleResetContact = () => {
    setName("");
    setEmail("");
    setPhone("");
    setMessage("");
    setContactError("");
    setContactSubmitted(false);
    setSubmittedInfo(null);
    setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  return (
    <section
      ref={sectionRef}
      id="vendors"
      aria-labelledby="vendor-heading"
      className="w-full bg-[#F8F8F7] border-y border-[#E5E5E3] py-12 sm:py-16 lg:py-20 scroll-mt-20"
    >
      <div className="w-full max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* 1. Editorial Header */}
        <div className="max-w-xl mb-8 sm:mb-11">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C5C59] mb-3">
            Vendor Onboarding &mdash;{" "}
            <span className="text-[#EA580C]">Now Open</span>
          </p>

          <h2
            id="vendor-heading"
            className="text-[28px] sm:text-[38px] font-bold tracking-[-0.025em] leading-[1.15] text-[#141B2D] mb-3.5"
          >
            Grow your brand on MyPlug
          </h2>

          <p className="text-[15px] sm:text-base text-[#5C5C59] leading-relaxed">
            Put your products in front of shoppers buying through chat, gifting,
            and direct browse.
          </p>
        </div>

        {/* 2. Founding Vendor Spotlight (2-Column Split Card) */}
        <div className="rounded-xl border border-[#E5E5E3] bg-white border-l-[3px] border-l-[#EA580C] overflow-hidden mb-6">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Column: Offer Statement */}
            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between md:border-r border-b md:border-b-0 border-[#E5E5E3]">
              <div>
                <p className="text-xs font-semibold text-[#EA580C] mb-3">
                  Founding vendors &middot; First 50 brands
                </p>

                <h3 className="text-xl sm:text-[22px] font-semibold tracking-[-0.02em] leading-snug text-[#141B2D] mb-3">
                  Unlock founding vendor privileges when you join early.
                </h3>
              </div>

              <p className="text-sm text-[#5C5C59] leading-relaxed">
                Early sellers receive priority onboarding, founding privileges,
                and first access as we roll out new growth tools.
              </p>
            </div>

            {/* Right Column: Hairline Perks List */}
            <div className="md:col-span-6 px-6 py-2 sm:px-8 sm:py-3 flex flex-col justify-center">
              <ul className="divide-y divide-[#E5E5E3] text-sm text-[#141B2D]">
                {FOUNDING_PERKS.map((perk) => (
                  <li key={perk} className="py-3.5 flex items-center gap-3">
                    <Check
                      className="w-4 h-4 flex-shrink-0 text-[#EA580C]"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 3. Three Core Benefits (Border-Divided 3-Column Strip) */}
        <div className="rounded-xl border border-[#E5E5E3] bg-white grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E5E3] mb-9 sm:mb-10">
          {CORE_BENEFITS.map(({ icon: Icon, title, description }) => (
            <div key={title} className="p-6 sm:p-7">
              <Icon
                className="w-5 h-5 text-[#141B2D] mb-4"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#141B2D] mb-1.5">
                {title}
              </h3>
              <p className="text-sm text-[#5C5C59] leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* 4. Simple 4-Step Horizontal Row */}
        <div className="border-t border-b border-[#E5E5E3] py-5 mb-8 sm:mb-9">
          <ol className="flex flex-wrap items-center gap-x-5 sm:gap-x-6 gap-y-2.5 text-sm">
            {ONBOARDING_STEPS.map((step, idx) => (
              <li key={step.num} className="inline-flex items-center gap-5 sm:gap-6">
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono text-xs text-[#7A7A75]">
                    {step.num}
                  </span>
                  <span className="font-medium text-[#141B2D]">
                    {step.label}
                  </span>
                </span>
                {idx < ONBOARDING_STEPS.length - 1 && (
                  <span
                    className="text-[#D4D4D0] select-none hidden sm:inline"
                    aria-hidden="true"
                  >
                    &middot;
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        {/* 5. Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onApply}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-medium transition-colors cursor-pointer shadow-sm"
            >
              <span>Apply to be a vendor</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#141B2D] bg-[#141B2D] hover:bg-[#24324a] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <span>Sign in</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleToggleContact()}
              aria-expanded={contactOpen}
              aria-controls="vendor-contact-panel"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#E5E5E3] bg-white hover:bg-[#F3F3F1] text-[#141B2D] text-sm font-medium transition-colors cursor-pointer"
            >
              <span>Contact us</span>
              <ChevronDown
                className={`w-4 h-4 text-[#5C5C59] transition-transform duration-200 ${
                  contactOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <p className="text-xs text-[#5C5C59]">
            Applications are reviewed within 48 hours.
          </p>
        </div>

        {/* 6. Expandable Inline Contact Us Panel */}
        <div
          id="vendor-contact-panel"
          aria-hidden={!contactOpen}
          className={`grid transition-all duration-200 ease-out ${
            contactOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="mt-6 rounded-xl border border-[#E5E5E3] bg-white overflow-hidden">
              {/* Panel Header */}
              <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#E5E5E3]">
                <div>
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#141B2D]">
                    Talk to our onboarding team
                  </h3>
                  <p className="text-xs text-[#5C5C59] mt-0.5">
                    Reach us directly by phone or email, or leave your details
                    and we&apos;ll get in touch.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleContact(false)}
                  aria-label="Close contact panel"
                  className="p-1.5 -mr-1 rounded-md text-[#7A7A75] hover:text-[#141B2D] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Direct Contact Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5E3] border-b border-[#E5E5E3] bg-[#F8F8F7]/70">
                <a
                  href="tel:0782009417"
                  className="group flex items-center gap-3.5 px-5 sm:px-6 py-3.5 hover:bg-[#F3F3F1] transition-colors"
                >
                  <Phone
                    className="w-4 h-4 flex-shrink-0 text-[#5C5C59] group-hover:text-[#EA580C] transition-colors"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                      Call us
                    </p>
                    <p className="text-sm font-medium font-mono text-[#141B2D] group-hover:text-[#EA580C] transition-colors">
                      0782009417
                    </p>
                  </div>
                </a>

                <a
                  href="mailto:myplugafrica@gmail.com"
                  className="group flex items-center gap-3.5 px-5 sm:px-6 py-3.5 hover:bg-[#F3F3F1] transition-colors"
                >
                  <Mail
                    className="w-4 h-4 flex-shrink-0 text-[#5C5C59] group-hover:text-[#EA580C] transition-colors"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                      Email us
                    </p>
                    <p className="text-sm font-medium text-[#141B2D] group-hover:text-[#EA580C] transition-colors truncate">
                      myplugafrica@gmail.com
                    </p>
                  </div>
                </a>
              </div>

              {/* Compact Inline Contact Form or Confirmation */}
              {!contactSubmitted ? (
                <form
                  onSubmit={handleContactSubmit}
                  className="p-5 sm:p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="vendor-contact-name"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Name <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        ref={nameInputRef}
                        id="vendor-contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="vendor-contact-email"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Email <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        id="vendor-contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@brand.co.ke"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="vendor-contact-phone"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Phone number <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        id="vendor-contact-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="07XX XXX XXX"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="vendor-contact-message"
                      className="block text-xs font-medium text-[#141B2D] mb-1.5"
                    >
                      Message{" "}
                      <span className="font-normal text-[#7A7A75]">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="vendor-contact-message"
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your brand or any questions about onboarding..."
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors resize-y"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                    {contactError ? (
                      <p className="text-xs text-red-600" role="alert">
                        {contactError}
                      </p>
                    ) : (
                      <p className="text-xs text-[#7A7A75]">
                        We typically respond within one business day.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                    >
                      {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      {submitting ? "Sending..." : "Send message"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-5 sm:p-6">
                  <p className="font-mono text-xs text-[#EA580C] mb-1.5">
                    MESSAGE SENT
                  </p>
                  <h4 className="text-[15px] font-semibold text-[#141B2D] mb-1.5">
                    Thanks for reaching out.
                  </h4>
                  <p className="text-sm text-[#5C5C59] leading-relaxed mb-5">
                    {submittedInfo
                      ? `Thanks, ${submittedInfo.name}. We've received your message and will reach out to you via ${submittedInfo.email} or ${submittedInfo.phone} shortly.`
                      : "Our onboarding team has received your note and will get back to you shortly."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleResetContact}
                      className="px-4 py-2 rounded-lg border border-[#E5E5E3] bg-white hover:bg-[#F8F8F7] text-[#141B2D] text-sm font-medium transition-colors cursor-pointer"
                    >
                      Send another message
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleContact(false)}
                      className="px-3 py-2 rounded-lg text-sm font-medium text-[#5C5C59] hover:text-[#141B2D] transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default VendorOnboardingSection;
