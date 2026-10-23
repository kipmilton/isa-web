import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  Search, 
  Eye,
  CheckCircle, 
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  RotateCcw,
  Calendar,
  User,
  Package,
  Check,
  X
} from "lucide-react";
import { ReturnService } from "@/services/returnService";
import { ReturnRequest } from "@/types/order";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

interface VendorReturnsProps {
  vendorId: string;
  theme?: "light" | "dark";
}

const VendorReturns = ({ vendorId, theme = "light" }: VendorReturnsProps) => {
  const { returnId } = useParams<{ returnId: string }>();
  const openedReturnId = useRef<string | null>(null);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState<ReturnRequest | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [vendorNotes, setVendorNotes] = useState("");
  const [processing, setProcessing] = useState<string | null>(null);
  const { toast } = useToast();
  const { formatPrice } = useCurrency();

  const isDark = theme === "dark";

  useEffect(() => {
    loadReturnRequests();
  }, [vendorId]);

  useEffect(() => {
    if (!returnId) { openedReturnId.current = null; return; }
    if (loading || openedReturnId.current === returnId) return;
    openedReturnId.current = returnId;
    const target = returnRequests.find(request => request.id === returnId);
    if (target) {
      setSelectedRequest(target);
      setShowDetails(true);
    } else {
      toast({ title: "Return unavailable", description: "This return could not be found in your store.", variant: "destructive" });
    }
  }, [returnId, returnRequests, loading, toast]);

  const loadReturnRequests = async () => {
    setLoading(true);
    try {
      const data = await ReturnService.getVendorReturnRequests(vendorId);
      setReturnRequests(data || []);
    } catch (error) {
      console.error('Error loading return requests:', error);
      toast({
        title: "Error",
        description: "Failed to load return requests",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">Pending</span>;
      case 'approved':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">Approved</span>;
      case 'rejected':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300">Rejected</span>;
      case 'completed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">Completed</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">{status}</span>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleAddNotes = async (requestId: string) => {
    if (!vendorNotes.trim()) {
      toast({
        title: "Notes Required",
        description: "Please enter some notes before submitting",
        variant: "destructive"
      });
      return;
    }

    setProcessing(requestId);
    try {
      await ReturnService.addVendorNotes(requestId, vendorNotes.trim());

      toast({
        title: "Notes Added",
        description: "Your notes have been added to the return request",
      });

      await loadReturnRequests();
      setVendorNotes("");
      setShowDetails(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add notes",
        variant: "destructive"
      });
    } finally {
      setProcessing(null);
    }
  };

  const handleViewDetails = (request: ReturnRequest) => {
    setSelectedRequest(request);
    setShowDetails(true);
  };

  const filteredRequests = returnRequests.filter(request => {
    const matchesSearch = request.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         request.reason?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (request.user as any)?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (request.user as any)?.last_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || request.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading returns...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search return requests by customer or reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-full pl-8 pr-4 py-1.5 text-xs border bg-slate-50 dark:bg-[#151109] border-slate-200 dark:border-[#3A2F20] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto">
          {["all", "pending", "approved", "rejected", "completed"].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap capitalize transition"
              style={{
                backgroundColor: statusFilter === st ? ORANGE : (isDark ? "#2A2218" : "#F3EDE4"),
                color: statusFilter === st ? "white" : (isDark ? "#F7F1E8" : "#1F1B16")
              }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Return Requests List */}
      <div className="space-y-3">
        {filteredRequests.length === 0 ? (
          <div className="rounded-2xl p-12 text-center border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm space-y-2">
            <RotateCcw className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No return requests found for your products.
            </p>
          </div>
        ) : (
          filteredRequests.map((request) => (
            <div 
              key={request.id} 
              className="rounded-2xl p-4 sm:p-5 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900 dark:text-white">
                    Request #{request.id.slice(-8)}
                  </span>
                  {getStatusBadge(request.status)}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(request.created_at)}
                  </span>
                  <span className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    {(request.user as any)?.first_name} {(request.user as any)?.last_name || 'Customer'}
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                    <Package className="h-3.5 w-3.5 text-orange-500" />
                    {(request.product as any)?.name || 'Product'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  <strong className="text-slate-900 dark:text-white">Reason:</strong> {request.reason}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-[#2D2316]">
                <div className="text-left sm:text-right">
                  <p className="text-[11px] text-slate-400">Order #{(request.order as any)?.order_number || request.order_id?.slice(0, 8)}</p>
                  <p className="text-xs font-bold" style={{ color: ORANGE }}>
                    {formatPrice((request.order as any)?.total_amount || 0)}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleViewDetails(request)}
                  className="rounded-xl text-xs h-8 font-semibold border-slate-200 dark:border-[#3A2F20]"
                >
                  <Eye className="h-3.5 w-3.5 mr-1" /> View Details
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Details Dialog */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-lg rounded-3xl p-5 border bg-white dark:bg-[#1F1911] border-slate-200 dark:border-[#3A2F20] shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <RotateCcw className="h-5 w-5" style={{ color: ORANGE }} />
              Return Request Details
            </DialogTitle>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#151109] border border-slate-200 dark:border-[#3A2F20]">
                <div>
                  <p className="text-[11px] text-slate-400">Status</p>
                  <div className="mt-0.5">{getStatusBadge(selectedRequest.status)}</div>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Created</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{formatDate(selectedRequest.created_at)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Return Type</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5 capitalize">{selectedRequest.return_type || 'Standard'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Customer</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {(selectedRequest.user as any)?.first_name} {(selectedRequest.user as any)?.last_name || 'Customer'}
                  </p>
                </div>
              </div>

              <div>
                <p className="font-bold text-slate-900 dark:text-white mb-1">Reason for Return</p>
                <p className="p-3 rounded-xl bg-slate-50 dark:bg-[#151109] border border-slate-200 dark:border-[#3A2F20] text-slate-700 dark:text-slate-300">
                  {selectedRequest.reason}
                </p>
              </div>

              {selectedRequest.message && (
                <div>
                  <p className="font-bold text-slate-900 dark:text-white mb-1">Customer Message</p>
                  <p className="p-3 rounded-xl bg-slate-50 dark:bg-[#151109] border border-slate-200 dark:border-[#3A2F20] text-slate-700 dark:text-slate-300">
                    {selectedRequest.message}
                  </p>
                </div>
              )}

              {/* Vendor Notes */}
              <div>
                <p className="font-bold text-slate-900 dark:text-white mb-1.5">Add Vendor Note</p>
                <Textarea
                  value={vendorNotes}
                  onChange={(e) => setVendorNotes(e.target.value)}
                  placeholder="Enter internal or resolution note for this return request..."
                  rows={2}
                  className="rounded-xl text-xs bg-slate-50 dark:bg-[#151109] border-slate-200 dark:border-[#3A2F20]"
                />
                <Button
                  size="sm"
                  onClick={() => handleAddNotes(selectedRequest.id)}
                  disabled={processing === selectedRequest.id}
                  className="mt-2 text-xs rounded-xl font-bold text-white"
                  style={{ backgroundColor: ORANGE }}
                >
                  {processing === selectedRequest.id ? "Saving..." : "Save Note"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorReturns;
