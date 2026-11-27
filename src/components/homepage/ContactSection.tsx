import { useState, type FormEvent, type RefObject } from "react";
import { Clock, Loader2, Mail, MapPin, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { ContactInquiryService } from "@/services/contactInquiryService";

interface ContactSectionProps {
  sectionRef?: RefObject<HTMLElement>;
}

const ContactSection = ({ sectionRef }: ContactSectionProps) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedInfo, setSubmittedInfo] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone || !trimmedMessage) {
      setErrorMsg("Please fill in your name, email, phone number, and message.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);

    const { error } = await ContactInquiryService.submitInquiry({
      inquiry_type: "customer",
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      subject: subject.trim() || undefined,
      message: trimmedMessage,
      source: "homepage_contact",
    });

    setSubmitting(false);

    if (error) {
      console.error("Failed to submit customer inquiry:", error);
      setErrorMsg(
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
    setSubmitted(true);
    toast.success("Message sent! Our team will get back to you shortly.");
  };

  const handleReset = () => {
    setName("");
    setEmail("");
    setPhone("");
    setSubject("");
    setMessage("");
    setErrorMsg("");
    setSubmitted(false);
    setSubmittedInfo(null);
  };

  return (
    <section
      ref={sectionRef}
      id="contact"
      aria-labelledby="contact-heading"
      className="w-full bg-white py-14 sm:py-20 scroll-mt-20"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Editorial Intro + Direct Channels */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#EA580C] mb-3">
              Contact us
            </p>
            <h2
              id="contact-heading"
              className="text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-[#141B2D] mb-4"
            >
              Have a question? We&apos;re here to help.
            </h2>
            <p className="text-[15px] sm:text-base text-[#5C5C59] leading-relaxed mb-8">
              Whether you need help with an order, gifting, delivery, or finding
              the right product, send us a note and our team will get back to you.
            </p>

            {/* Direct Contact Cards */}
            <div className="rounded-xl border border-[#E5E5E3] bg-[#F8F8F7] divide-y divide-[#E5E5E3] overflow-hidden">
              <a
                href="tel:0782009417"
                className="group flex items-center gap-4 px-5 py-4 hover:bg-white transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E5E5E3] flex items-center justify-center text-[#141B2D] group-hover:text-[#EA580C] group-hover:border-[#EA580C]/40 transition-colors">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                    Call or WhatsApp
                  </p>
                  <p className="text-sm font-semibold font-mono text-[#141B2D] group-hover:text-[#EA580C] transition-colors">
                    0782009417
                  </p>
                </div>
              </a>

              <a
                href="mailto:myplugafrica@gmail.com"
                className="group flex items-center gap-4 px-5 py-4 hover:bg-white transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E5E5E3] flex items-center justify-center text-[#141B2D] group-hover:text-[#EA580C] group-hover:border-[#EA580C]/40 transition-colors">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                    Email us
                  </p>
                  <p className="text-sm font-semibold text-[#141B2D] group-hover:text-[#EA580C] transition-colors truncate">
                    myplugafrica@gmail.com
                  </p>
                </div>
              </a>

              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E5E5E3] flex items-center justify-center text-[#141B2D]">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                    Support hours
                  </p>
                  <p className="text-sm font-medium text-[#141B2D]">
                    Mon &ndash; Sat, 8:00 AM &ndash; 6:00 PM EAT
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E5E5E3] flex items-center justify-center text-[#141B2D]">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7A7A75]">
                    Location
                  </p>
                  <p className="text-sm font-medium text-[#141B2D]">
                    Nairobi, Kenya (Countrywide delivery)
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Customer Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E5E5E3] bg-[#F8F8F7] p-6 sm:p-8 lg:p-9">
              {!submitted ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="mb-2">
                    <h3 className="text-lg font-semibold text-[#141B2D]">
                      Send us a message
                    </h3>
                    <p className="text-xs text-[#5C5C59] mt-0.5">
                      Fill in your details below and we&apos;ll respond as soon
                      as possible.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="customer-contact-name"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Full name <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        id="customer-contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Jane Wanjiku"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="customer-contact-phone"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Phone number <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        id="customer-contact-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="07XX XXX XXX"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="customer-contact-email"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Email address <span className="text-[#EA580C]">*</span>
                      </label>
                      <input
                        id="customer-contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="customer-contact-subject"
                        className="block text-xs font-medium text-[#141B2D] mb-1.5"
                      >
                        Topic{" "}
                        <span className="font-normal text-[#7A7A75]">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="customer-contact-subject"
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Order help, gifting, delivery..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="customer-contact-message"
                      className="block text-xs font-medium text-[#141B2D] mb-1.5"
                    >
                      Message <span className="text-[#EA580C]">*</span>
                    </label>
                    <textarea
                      id="customer-contact-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can we help you today?"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E5E3] bg-white text-[#141B2D] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#141B2D] focus:ring-1 focus:ring-[#141B2D] transition-colors resize-y"
                    />
                  </div>

                  {errorMsg && (
                    <p className="text-xs text-red-600" role="alert">
                      {errorMsg}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                    <p className="text-xs text-[#7A7A75]">
                      We typically respond within one business day.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer shadow-sm"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      {submitting ? "Sending..." : "Send message"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="py-6">
                  <p className="font-mono text-xs text-[#EA580C] mb-2">
                    MESSAGE RECEIVED
                  </p>
                  <h3 className="text-xl font-semibold text-[#141B2D] mb-2">
                    Thanks for reaching out!
                  </h3>
                  <p className="text-sm text-[#5C5C59] leading-relaxed mb-6">
                    {submittedInfo
                      ? `Hi ${submittedInfo.name}, our customer support team has received your message and will contact you via ${submittedInfo.email} or ${submittedInfo.phone} shortly.`
                      : "Our customer support team has received your message and will get back to you shortly."}
                  </p>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2 rounded-lg border border-[#E5E5E3] bg-white hover:bg-[#F3F3F1] text-[#141B2D] text-sm font-medium transition-colors cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
