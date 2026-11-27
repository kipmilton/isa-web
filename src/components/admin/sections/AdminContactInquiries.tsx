import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Inbox,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  ContactInquiryService,
  type ContactInquiry,
  type ContactInquiryStatus,
  type ContactInquiryType,
} from "@/services/contactInquiryService";

interface AdminContactInquiriesProps {
  type: ContactInquiryType;
}

const STATUS_BADGE: Record<
  ContactInquiryStatus,
  { label: string; className: string }
> = {
  new: {
    label: "New",
    className: "bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-100",
  },
  contacted: {
    label: "Contacted",
    className: "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100",
  },
  resolved: {
    label: "Resolved",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100",
  },
};

const AdminContactInquiries = ({ type }: AdminContactInquiriesProps) => {
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ContactInquiryStatus>("all");
  const [selected, setSelected] = useState<ContactInquiry | null>(null);
  const [editStatus, setEditStatus] = useState<ContactInquiryStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const isVendor = type === "vendor";
  const pageTitle = isVendor ? "Vendor Contacts" : "Customer Contacts";
  const pageSubtitle = isVendor
    ? "Inquiries submitted by prospective and current vendors from the Vendor Onboarding section."
    : "Messages submitted by shoppers from the homepage Contact Us form.";

  const loadInquiries = async () => {
    setLoading(true);
    const { data, error } = await ContactInquiryService.getInquiries(type);
    if (error) {
      console.error("Failed to fetch inquiries:", error);
      toast.error("Could not load contact inquiries.");
    }
    setInquiries(data);
    setLoading(false);
  };

  useEffect(() => {
    loadInquiries();
  }, [type]);

  const counts = useMemo(() => {
    return {
      all: inquiries.length,
      new: inquiries.filter((i) => i.status === "new").length,
      contacted: inquiries.filter((i) => i.status === "contacted").length,
      resolved: inquiries.filter((i) => i.status === "resolved").length,
    };
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        (item.subject || "").toLowerCase().includes(q) ||
        (item.message || "").toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery, statusFilter]);

  const openDetail = (item: ContactInquiry) => {
    setSelected(item);
    setEditStatus(item.status);
    setEditNotes(item.admin_notes || "");
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    const { error } = await ContactInquiryService.updateInquiry(selected.id, {
      status: editStatus,
      admin_notes: editNotes,
    });
    setSaving(false);

    if (error) {
      toast.error("Failed to update inquiry.");
      return;
    }

    toast.success("Inquiry updated.");
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === selected.id
          ? { ...item, status: editStatus, admin_notes: editNotes }
          : item
      )
    );
    setSelected((prev) =>
      prev ? { ...prev, status: editStatus, admin_notes: editNotes } : null
    );
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      "Delete this contact inquiry permanently?"
    );
    if (!confirmed) return;

    const { error } = await ContactInquiryService.deleteInquiry(id);
    if (error) {
      toast.error("Failed to delete inquiry.");
      return;
    }

    toast.success("Inquiry deleted.");
    setInquiries((prev) => prev.filter((item) => item.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{pageTitle}</h1>
          <p className="text-gray-600 mt-1">{pageSubtitle}</p>
        </div>
        <Button
          variant="outline"
          onClick={loadInquiries}
          disabled={loading}
          className="self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Total</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{counts.all}</p>
            </div>
            <Inbox className="w-5 h-5 text-gray-400" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">New</p>
              <p className="text-2xl font-bold text-orange-600 mt-1">{counts.new}</p>
            </div>
            <Clock className="w-5 h-5 text-orange-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Contacted</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{counts.contacted}</p>
            </div>
            <MessageSquare className="w-5 h-5 text-blue-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Resolved</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{counts.resolved}</p>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <CardTitle className="text-lg">
              {isVendor ? "Vendor Inquiries" : "Customer Inquiries"} ({filtered.length})
            </CardTitle>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, phone..."
                  className="pl-9 w-full sm:w-64"
                />
              </div>

              <div className="inline-flex rounded-lg border bg-gray-50 p-0.5 text-xs">
                {(["all", "new", "contacted", "resolved"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors cursor-pointer ${
                      statusFilter === st
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-gray-500">
              Loading {pageTitle.toLowerCase()}...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Inbox className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="font-medium text-gray-700">No inquiries found</p>
              <p className="text-xs text-gray-500 mt-1">
                {searchQuery || statusFilter !== "all"
                  ? "Try clearing your search or status filter."
                  : `New ${isVendor ? "vendor" : "customer"} contact submissions will appear here automatically.`}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => {
                    const badge = STATUS_BADGE[item.status] || STATUS_BADGE.new;
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium text-gray-900">{item.name}</div>
                          <a
                            href={`mailto:${item.email}`}
                            className="text-xs text-gray-500 hover:text-orange-600"
                          >
                            {item.email}
                          </a>
                        </TableCell>
                        <TableCell>
                          <a
                            href={`tel:${item.phone}`}
                            className="text-sm font-mono text-gray-700 hover:text-orange-600"
                          >
                            {item.phone}
                          </a>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {item.subject && (
                            <p className="text-xs font-semibold text-gray-800 truncate">
                              {item.subject}
                            </p>
                          )}
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {item.message || "—"}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={badge.className}>
                            {badge.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-gray-500 whitespace-nowrap">
                          {formatDate(item.created_at)}
                        </TableCell>
                        <TableCell className="text-right space-x-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDetail(item)}
                          >
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDelete(item.id)}
                            aria-label="Delete inquiry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail & Status Management Dialog */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.name}</DialogTitle>
            <DialogDescription>
              Submitted {selected ? formatDate(selected.created_at) : ""}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border bg-gray-50 p-3 text-sm">
                <a
                  href={`mailto:${selected.email}`}
                  className="flex items-center gap-2 text-gray-700 hover:text-orange-600 truncate"
                >
                  <Mail className="w-4 h-4 shrink-0 text-gray-400" />
                  <span className="truncate">{selected.email}</span>
                </a>
                <a
                  href={`tel:${selected.phone}`}
                  className="flex items-center gap-2 text-gray-700 hover:text-orange-600 font-mono"
                >
                  <Phone className="w-4 h-4 shrink-0 text-gray-400" />
                  <span>{selected.phone}</span>
                </a>
              </div>

              {selected.subject && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                    Topic
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    {selected.subject}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                  Message
                </p>
                <div className="rounded-lg border bg-white p-3 text-sm text-gray-700 whitespace-pre-line min-h-[72px]">
                  {selected.message || "No additional message provided."}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                  Status
                </p>
                <div className="flex gap-2">
                  {(["new", "contacted", "resolved"] as ContactInquiryStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEditStatus(st)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize border transition-colors cursor-pointer ${
                          editStatus === st
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                  Internal Notes
                </p>
                <Textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add follow-up notes for the team..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminContactInquiries;
