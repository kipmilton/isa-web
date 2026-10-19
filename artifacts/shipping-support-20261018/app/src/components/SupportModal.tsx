import { useState, useEffect } from "react";
import { 
  X, 
  LifeBuoy, 
  MessageCircle, 
  Plus, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  ChevronRight, 
  Send, 
  Phone, 
  Mail, 
  HelpCircle,
  Headset
} from "lucide-react";
import { SupportService } from "@/services/supportService";
import { SupportTicket } from "@/types/support";
import { useToast } from "@/hooks/use-toast";

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onNavigateToChat?: () => void;
  startWithNewTicket?: boolean;
  initialSubject?: string;
  initialTicketId?: string;
}

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

export default function SupportModal({ isOpen, onClose, user, onNavigateToChat, startWithNewTicket = false, initialSubject = '', initialTicketId }: SupportModalProps) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreateTicket, setShowCreateTicket] = useState(startWithNewTicket);
  const [creating, setCreating] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  const [formData, setFormData] = useState({
    subject: initialSubject,
    message: '',
    category: 'order',
    priority: 'medium' as 'low' | 'medium' | 'high'
  });

  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      void loadTickets();
      const timer = setInterval(() => void loadTickets(false), 15000);
      const refresh = () => void loadTickets(false);
      window.addEventListener('focus', refresh);
      return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
    }
  }, [isOpen, user?.id]);

  const loadTickets = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const { data, error } = await SupportService.getMyTickets();
      if (error) throw error;
      setLoadError('');
      setTickets(data || []);
      setSelectedTicket(current => (data || []).find(ticket => ticket.id === (current?.id || (showLoading ? initialTicketId : undefined))) || null);
    } catch (e) {
      setLoadError("Unable to load tickets. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subject.trim() || !formData.message.trim()) {
      toast({
        title: "Incomplete fields",
        description: "Please fill in a subject and message.",
        variant: "destructive"
      });
      return;
    }

    setCreating(true);
    try {
      const { data: ticket, error } = await SupportService.createTicket(formData);
      if (error) throw error;
      if (!ticket?.id) throw new Error("Ticket was not saved. Please try again.");

      toast({
        title: "Ticket Submitted",
        description: "Our support team has received your ticket and will assist you shortly."
      });
      setFormData({ subject: '', message: '', category: 'order', priority: 'medium' });
      setShowCreateTicket(false);
      await loadTickets();
    } catch (error: any) {
      toast({
        title: "Failed to submit ticket",
        description: error.message || "Please try again.",
        variant: "destructive"
      });
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end animate-in fade-in duration-200">
      <div 
        className="fixed inset-x-0 top-12 sm:top-16 bottom-0 z-50 flex flex-col mx-auto w-full max-w-3xl bg-white dark:bg-[#151109] rounded-t-[2rem] shadow-2xl border-t border-x border-slate-200 dark:border-[#3A2F20] overflow-hidden animate-in slide-in-from-bottom duration-300"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#2A2216] bg-white/95 dark:bg-[#151109]/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Headset className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F7F1E8]">Help & Support Center</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E7D6B]">Customer service, tickets & answers</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-[#251E14] text-slate-500 hover:text-slate-900 dark:text-[#B8A896] dark:hover:text-[#F7F1E8] transition hover:scale-105"
            aria-label="Close Support"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Direct Contact Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-3xl border border-slate-200/80 dark:border-[#3A2F20] bg-slate-50/70 dark:bg-[#1A140B] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F7F1E8]">Ask MyPlug AI</h4>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E7D6B]">Instant product recommendations</p>
                </div>
              </div>
              {onNavigateToChat && (
                <button
                  onClick={() => { onClose(); onNavigateToChat(); }}
                  className="rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
                  style={{ backgroundColor: TEAL }}
                >
                  Chat
                </button>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200/80 dark:border-[#3A2F20] bg-slate-50/70 dark:bg-[#1A140B] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-500/10 text-[#FF6A00]">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F7F1E8]">Email Support</h4>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E7D6B]">support@myplug.co.ke</p>
                </div>
              </div>
              <a
                href="mailto:support@myplug.co.ke"
                className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-[#B8A896] bg-slate-200/80 dark:bg-[#251E14] hover:bg-slate-300 dark:hover:bg-[#32281B] transition"
              >
                Send Email
              </a>
            </div>
          </div>

          {/* Tickets Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F7F1E8]">My Support Tickets</h3>
                <p className="text-xs text-slate-400 dark:text-[#8E7D6B]">Track ongoing inquiries & resolutions</p>
              </div>

              {!showCreateTicket && (
                <button
                  onClick={() => setShowCreateTicket(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold text-white shadow-md transition hover:opacity-90"
                  style={{ backgroundColor: ORANGE }}
                >
                  <Plus className="h-4 w-4" />
                  New Ticket
                </button>
              )}
            </div>

            {/* Create Ticket Form */}
            {showCreateTicket && (
              <form onSubmit={handleCreateTicket} className="rounded-3xl border border-[#FF6A00]/40 bg-orange-50/30 dark:bg-[#1E170E] p-5 space-y-4 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-orange-100 dark:border-[#2A2216] pb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F7F1E8]">
                    Create New Support Ticket
                  </h4>
                  <button type="button" onClick={() => setShowCreateTicket(false)} className="text-slate-400 hover:text-slate-700">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-[#B8A896]">Subject</label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData(f => ({ ...f, subject: e.target.value }))}
                    placeholder="Brief description of the issue..."
                    className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-[#3A2F20] bg-white dark:bg-[#151109] px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#F7F1E8] focus:ring-2 focus:ring-[#FF6A00]/40 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-[#B8A896]">Category</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData(f => ({ ...f, category: e.target.value }))}
                      className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-[#3A2F20] bg-white dark:bg-[#151109] px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#F7F1E8] focus:ring-2 focus:ring-[#FF6A00]/40 focus:outline-none"
                    >
                      <option value="order">Order & Tracking</option>
                      <option value="payment">Payment & Billing</option>
                      <option value="vendor">Vendor Issue</option>
                      <option value="product">Product Quality / Return</option>
                      <option value="account">Account & App</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-[#B8A896]">Priority</label>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData(f => ({ ...f, priority: e.target.value as any }))}
                      className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-[#3A2F20] bg-white dark:bg-[#151109] px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#F7F1E8] focus:ring-2 focus:ring-[#FF6A00]/40 focus:outline-none"
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High / Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-[#B8A896]">Message / Details</label>
                  <textarea
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData(f => ({ ...f, message: e.target.value }))}
                    placeholder="Describe your issue with order numbers if applicable..."
                    className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-[#3A2F20] bg-white dark:bg-[#151109] px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#F7F1E8] focus:ring-2 focus:ring-[#FF6A00]/40 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateTicket(false)}
                    className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 dark:text-[#B8A896] hover:bg-slate-200 dark:hover:bg-[#251E14]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md transition disabled:opacity-40"
                    style={{ backgroundColor: ORANGE }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {creating ? "Submitting..." : "Send Ticket"}
                  </button>
                </div>
              </form>
            )}

            {/* Ticket List */}
            {loadError && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{loadError}<button type="button" onClick={() => void loadTickets()} className="ml-2 underline">Retry</button></p>}
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-6 w-6 border-2 border-[#FF6A00] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : tickets.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 dark:border-[#3A2F20] p-8 text-center text-xs text-slate-400 dark:text-[#8E7D6B] space-y-1">
                <p className="font-semibold text-slate-700 dark:text-[#B8A896]">No tickets opened yet</p>
                <p>If you encounter any issues with deliveries or products, submit a ticket above.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => {
                  const isResolved = ['resolved', 'closed'].includes(t.status?.toLowerCase());
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className="rounded-3xl border border-slate-200/80 dark:border-[#3A2F20] bg-white dark:bg-[#1A140B] p-4 cursor-pointer hover:shadow-md transition space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-[#F7F1E8]">
                          {t.title}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                          isResolved 
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          {t.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#8E7D6B] line-clamp-2">
                        {t.description}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-[#8E7D6B] pt-1">
                        <span className="capitalize">Category: {t.category}</span>
                        <span>{new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick FAQ Accordion */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-[#3A2F20] bg-slate-50/50 dark:bg-[#1A140B] p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F7F1E8] flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[#FF6A00]" />
              Frequently Asked Questions
            </h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-[#B8A896]">
              <div className="rounded-2xl bg-white dark:bg-[#251E14] p-3 border border-slate-100 dark:border-[#3A2F20]">
                <p className="font-bold text-slate-800 dark:text-[#E8DDD0]">How long does delivery take?</p>
                <p className="text-[11px] text-slate-500 dark:text-[#8E7D6B] mt-0.5">
                  Standard deliveries in Nairobi arrive within 24-48 hours. Countrywide deliveries take 2-4 business days.
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#251E14] p-3 border border-slate-100 dark:border-[#3A2F20]">
                <p className="font-bold text-slate-800 dark:text-[#E8DDD0]">How do returns work?</p>
                <p className="text-[11px] text-slate-500 dark:text-[#8E7D6B] mt-0.5">
                  Eligible items can be returned within 24 hours of recorded delivery through “Returns / support” in My Orders.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Ticket Dialog */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#151109] border border-slate-200 dark:border-[#3A2F20] p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2A2216] pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#F7F1E8]">Ticket #{selectedTicket.id.slice(0, 8)}</h3>
              <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-bold text-slate-800 dark:text-[#E8DDD0]">{selectedTicket.title}</p>
              <p className="text-slate-600 dark:text-[#B8A896] leading-relaxed whitespace-pre-wrap">{selectedTicket.description}</p>
              {selectedTicket.response && <div className="rounded-2xl bg-teal-50 p-4 dark:bg-teal-950/30"><p className="mb-2 font-semibold text-teal-800 dark:text-teal-300">Support reply</p><p className="whitespace-pre-wrap">{selectedTicket.response}</p></div>}
              <div className="pt-3 border-t border-slate-100 dark:border-[#2A2216] text-[11px] text-slate-400 dark:text-[#8E7D6B] flex justify-between">
                <span>Status: <strong className="capitalize text-slate-700 dark:text-[#E8DDD0]">{selectedTicket.status}</strong></span>
                <span>Priority: <strong className="capitalize text-slate-700 dark:text-[#E8DDD0]">{selectedTicket.priority}</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
