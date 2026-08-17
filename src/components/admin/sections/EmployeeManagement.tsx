// @ts-nocheck
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Users, Plus, Search, Filter, UserCheck, UserX,
  Eye, Pencil, Building2, Calendar, Phone,
  ShieldCheck, AlertCircle, Loader2, Check, X,
  Briefcase, History, UserMinus,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Employee {
  id: string;
  user_id: string | null;           // null for historical/account-less employees
  employee_id: string;              // MP-000001
  first_name: string | null;        // stored directly for account-less employees
  last_name: string | null;
  job_title: string | null;
  department: string | null;
  employment_type: string;
  employee_role: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  manager_id: string | null;
  // Joined from profiles (only when user_id is set)
  profiles?: {
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  } | null;
}

interface AuditEntry {
  id: string;
  action: string;
  changed_by: string | null;
  old_values: any;
  new_values: any;
  notes: string | null;
  created_at: string;
  changer?: { first_name: string | null; last_name: string | null; email: string | null };
}

// ─── Constants ───────────────────────────────────────────────────────────────

const EMPLOYEE_ROLES = [
  { value: "ceo",                        label: "CEO – Chief Executive Officer",     exec: true },
  { value: "cto",                        label: "CTO – Chief Technology Officer",    exec: true },
  { value: "main_admin",                 label: "Main Admin",                        exec: true },
  { value: "product_manager",            label: "Product Manager",                   exec: false },
  { value: "vendor_manager",             label: "Vendor Manager",                    exec: false },
  { value: "digital_marketing_manager",  label: "Social Media / Marketing Manager",  exec: false },
  { value: "vendor_admin",               label: "Vendor Admin",                      exec: false },
  { value: "order_admin",               label: "Order Admin",                        exec: false },
  { value: "customer_service_admin",     label: "Customer Service Admin",            exec: false },
  { value: "vendor_approver",            label: "Vendor Approver",                   exec: false },
  { value: "product_approver",           label: "Product Approver",                  exec: false },
];

const DEPARTMENTS = [
  "Executive", "Technology", "Product", "Operations",
  "Marketing", "Customer Success", "Finance", "HR",
];

const EMPLOYMENT_TYPES = [
  { value: "full_time",  label: "Full Time" },
  { value: "part_time",  label: "Part Time" },
  { value: "contract",   label: "Contract" },
  { value: "intern",     label: "Intern" },
];

const STATUSES = [
  { value: "active",     label: "Active",     color: "bg-green-100 text-green-800" },
  { value: "inactive",   label: "Inactive",   color: "bg-gray-100 text-gray-600" },
  { value: "on_leave",   label: "On Leave",   color: "bg-yellow-100 text-yellow-800" },
  { value: "suspended",  label: "Suspended",  color: "bg-orange-100 text-orange-800" },
  { value: "terminated", label: "Terminated", color: "bg-red-100 text-red-800" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string) {
  const s = STATUSES.find(x => x.value === status);
  return (
    <Badge className={`${s?.color ?? "bg-gray-100 text-gray-600"} border-0 text-xs font-medium`}>
      {s?.label ?? status}
    </Badge>
  );
}

function roleBadge(role: string) {
  const r = EMPLOYEE_ROLES.find(x => x.value === role);
  const label = r ? r.label.split(" – ")[0] : role.replace(/_/g, " ");
  const isExec = r?.exec ?? false;
  return (
    <Badge className={`${isExec ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"} border-0 text-xs font-medium capitalize`}>
      {label}
    </Badge>
  );
}

/** Derive display name from employee record — prefers profile data, falls back to stored names */
function displayName(emp: Employee): string {
  // If linked to an account, use profile data
  if (emp.profiles?.first_name || emp.profiles?.last_name) {
    return `${emp.profiles.first_name ?? ""} ${emp.profiles.last_name ?? ""}`.trim();
  }
  // If the email is available (linked account with no name set)
  if (emp.profiles?.email) {
    return emp.profiles.email.split("@")[0];
  }
  // Historical / account-less employee: use stored first/last name
  if (emp.first_name || emp.last_name) {
    return `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim();
  }
  return "Unknown";
}

function displayEmail(emp: Employee): string | null {
  return emp.profiles?.email ?? null;
}

function hasAccount(emp: Employee): boolean {
  return emp.user_id !== null;
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props {
  currentUserId: string;
  adminRole?: any;
}

type CreateMode = "with-account" | "no-account";
type CreateStep = "choose-mode" | "search-user" | "confirm";

const EmployeeManagement = ({ currentUserId, adminRole }: Props) => {
  const { toast } = useToast();

  // ── List state
  const [employees, setEmployees]     = useState<Employee[]>([]);
  const [loading, setLoading]         = useState(true);
  const [searchTerm, setSearchTerm]   = useState("");
  const [filterRole, setFilterRole]   = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // ── Detail panel
  const [selectedEmp, setSelectedEmp]   = useState<Employee | null>(null);
  const [auditLog, setAuditLog]         = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // ── Create dialog
  const [showCreate, setShowCreate]     = useState(false);
  const [createMode, setCreateMode]     = useState<CreateMode>("with-account");
  const [createStep, setCreateStep]     = useState<CreateStep>("choose-mode");
  const [searchEmail, setSearchEmail]   = useState("");
  const [foundUser, setFoundUser]       = useState<any>(null);
  const [searchingUser, setSearchingUser] = useState(false);

  // Create form
  const [newRole, setNewRole]               = useState("");
  const [newJobTitle, setNewJobTitle]       = useState("");
  const [newDepartment, setNewDepartment]   = useState("");
  const [newEmpType, setNewEmpType]         = useState("full_time");
  const [newPhone, setNewPhone]             = useState("");
  const [newNotes, setNewNotes]             = useState("");
  const [newStartDate, setNewStartDate]     = useState(new Date().toISOString().split("T")[0]);
  const [newEndDate, setNewEndDate]         = useState("");
  const [newStatus, setNewStatus]           = useState("active");
  const [newFirstName, setNewFirstName]     = useState("");
  const [newLastName, setNewLastName]       = useState("");
  const [creating, setCreating]             = useState(false);

  // ── Status change dialog
  const [statusDialog, setStatusDialog]   = useState<Employee | null>(null);
  const [chgStatus, setChgStatus]         = useState("");
  const [chgNote, setChgNote]             = useState("");
  const [savingStatus, setSavingStatus]   = useState(false);

  // ── Edit dialog
  const [editDialog, setEditDialog]     = useState<Employee | null>(null);
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editDept, setEditDept]         = useState("");
  const [editEmpType, setEditEmpType]   = useState("");
  const [editPhone, setEditPhone]       = useState("");
  const [editNotes, setEditNotes]       = useState("");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [savingEdit, setSavingEdit]     = useState(false);

  // ─── Data ────────────────────────────────────────────────────────────────

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .order("employee_id", { ascending: true });
      if (error) throw error;

      // Fetch profiles in parallel (only for employees with accounts)
      const withProfiles = await Promise.all(
        (data ?? []).map(async emp => {
          if (!emp.user_id) return { ...emp, profiles: null };
          const { data: prof } = await supabase
            .from("profiles")
            .select("first_name, last_name, email")
            .eq("id", emp.user_id)
            .single();
          return { ...emp, profiles: prof ?? null };
        })
      );
      setEmployees(withProfiles);
    } catch {
      toast({ title: "Error", description: "Failed to load employees.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchAuditLog = async (employeeId: string) => {
    setAuditLoading(true);
    try {
      const { data, error } = await supabase
        .from("employee_audit_log")
        .select("*")
        .eq("employee_id", employeeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const withChangers = await Promise.all(
        (data ?? []).map(async entry => {
          if (!entry.changed_by) return entry;
          const { data: prof } = await supabase
            .from("profiles")
            .select("first_name, last_name, email")
            .eq("id", entry.changed_by)
            .single();
          return { ...entry, changer: prof ?? null };
        })
      );
      setAuditLog(withChangers);
    } catch {
      toast({ title: "Error", description: "Failed to load audit log.", variant: "destructive" });
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);

  // ─── Filtering ───────────────────────────────────────────────────────────

  const filtered = employees.filter(emp => {
    const name  = displayName(emp).toLowerCase();
    const email = displayEmail(emp)?.toLowerCase() ?? "";
    const id    = emp.employee_id.toLowerCase();
    const q     = searchTerm.toLowerCase();
    return (
      (!q || name.includes(q) || email.includes(q) || id.includes(q)) &&
      (filterRole   === "all" || emp.employee_role === filterRole) &&
      (filterStatus === "all" || emp.status        === filterStatus)
    );
  });

  // ─── Create Employee ─────────────────────────────────────────────────────

  const resetCreateForm = () => {
    setCreateMode("with-account");
    setCreateStep("choose-mode");
    setSearchEmail(""); setFoundUser(null);
    setNewRole(""); setNewJobTitle(""); setNewDepartment("");
    setNewEmpType("full_time"); setNewPhone(""); setNewNotes("");
    setNewStartDate(new Date().toISOString().split("T")[0]);
    setNewEndDate(""); setNewStatus("active");
    setNewFirstName(""); setNewLastName("");
  };

  const handleSearchUser = async () => {
    if (!searchEmail.trim()) return;
    setSearchingUser(true);
    setFoundUser(null);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, email, user_type, phone")
        .eq("email", searchEmail.trim().toLowerCase())
        .single();

      if (error || !data) {
        toast({ title: "User not found", description: "No account exists with that email.", variant: "destructive" });
        return;
      }
      const already = employees.find(e => e.user_id === data.id);
      if (already) {
        toast({ title: "Already an employee", description: `This user is already ${already.employee_id}.`, variant: "destructive" });
        return;
      }
      setFoundUser(data);
      setNewPhone(data.phone ?? "");
      setCreateStep("confirm");
    } catch {
      toast({ title: "Error", description: "Search failed.", variant: "destructive" });
    } finally {
      setSearchingUser(false);
    }
  };

  const handleCreateEmployee = async () => {
    if (!newRole) {
      toast({ title: "Missing role", description: "Please select a role.", variant: "destructive" });
      return;
    }
    if (createMode === "no-account" && !newFirstName.trim()) {
      toast({ title: "Missing name", description: "Please enter at least a first name.", variant: "destructive" });
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase.rpc("rpc_create_employee", {
        p_employee_role:   newRole,
        p_job_title:       newJobTitle  || null,
        p_department:      newDepartment || null,
        p_employment_type: newEmpType,
        p_start_date:      newStartDate,
        p_end_date:        newEndDate   || null,
        p_phone:           newPhone     || null,
        p_notes:           newNotes     || null,
        p_status:          newStatus,
        p_user_id:         createMode === "with-account" ? foundUser?.id ?? null : null,
        p_first_name:      createMode === "no-account"   ? newFirstName.trim() || null : null,
        p_last_name:       createMode === "no-account"   ? newLastName.trim()  || null : null,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "Unknown error");

      toast({ title: "Employee created!", description: `Employee ID: ${data.employee_id}` });
      setShowCreate(false);
      resetCreateForm();
      fetchEmployees();
    } catch (err: any) {
      toast({ title: "Failed", description: err.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  // ─── Status Change ───────────────────────────────────────────────────────

  const openStatusDialog = (emp: Employee) => {
    setStatusDialog(emp);
    setChgStatus(emp.status);
    setChgNote("");
  };

  const handleUpdateStatus = async () => {
    if (!statusDialog) return;
    setSavingStatus(true);
    try {
      const { data, error } = await supabase.rpc("rpc_update_employee_status", {
        p_employee_id: statusDialog.id,
        p_status:      chgStatus,
        p_notes:       chgNote || null,
      });
      if (error) throw error;
      toast({ title: "Status updated" });
      setStatusDialog(null);
      fetchEmployees();
      if (selectedEmp?.id === statusDialog.id) fetchAuditLog(selectedEmp.id);
    } catch (err: any) {
      toast({ title: "Failed", description: err.message, variant: "destructive" });
    } finally {
      setSavingStatus(false);
    }
  };

  // ─── Edit Info ───────────────────────────────────────────────────────────

  const openEditDialog = (emp: Employee) => {
    setEditDialog(emp);
    setEditJobTitle(emp.job_title ?? "");
    setEditDept(emp.department ?? "");
    setEditEmpType(emp.employment_type ?? "full_time");
    setEditPhone(emp.phone ?? "");
    setEditNotes(emp.notes ?? "");
    setEditFirstName(emp.first_name ?? "");
    setEditLastName(emp.last_name ?? "");
  };

  const handleSaveEdit = async () => {
    if (!editDialog) return;
    setSavingEdit(true);
    try {
      const { data, error } = await supabase.rpc("rpc_update_employee_info", {
        p_employee_id:     editDialog.id,
        p_job_title:       editJobTitle || null,
        p_department:      editDept     || null,
        p_employment_type: editEmpType  || null,
        p_phone:           editPhone    || null,
        p_notes:           editNotes    || null,
        p_manager_id:      null,
        p_first_name:      editFirstName || null,
        p_last_name:       editLastName  || null,
      });
      if (error) throw error;
      toast({ title: "Employee updated" });
      setEditDialog(null);
      fetchEmployees();
    } catch (err: any) {
      toast({ title: "Failed", description: err.message, variant: "destructive" });
    } finally {
      setSavingEdit(false);
    }
  };

  // ─── Stats ───────────────────────────────────────────────────────────────

  const stats = {
    total:      employees.length,
    active:     employees.filter(e => e.status === "active").length,
    onLeave:    employees.filter(e => e.status === "on_leave").length,
    executives: employees.filter(e => ["ceo","cto","main_admin"].includes(e.employee_role)).length,
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employee Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage MyPlug team members and their roles</p>
        </div>
        <Dialog open={showCreate} onOpenChange={open => { setShowCreate(open); if (!open) resetCreateForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2">
              <Plus className="w-4 h-4" /> Add Employee
            </Button>
          </DialogTrigger>

          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add New Employee</DialogTitle>
              <DialogDescription>
                {createStep === "choose-mode"  && "How should this employee be added?"}
                {createStep === "search-user"  && "Search for the employee's existing MyPlug account."}
                {createStep === "confirm" && createMode === "with-account" && `Setting up record for ${foundUser?.first_name ?? foundUser?.email}.`}
                {createStep === "confirm" && createMode === "no-account"   && "Creating a historical record for an employee without an account."}
              </DialogDescription>
            </DialogHeader>

            {/* Step 1: choose mode */}
            {createStep === "choose-mode" && (
              <div className="grid grid-cols-2 gap-3 py-2">
                <button
                  onClick={() => { setCreateMode("with-account"); setCreateStep("search-user"); }}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-left transition-colors group"
                >
                  <UserCheck className="w-6 h-6 text-blue-500 mb-2" />
                  <div className="font-medium text-sm text-gray-900 group-hover:text-blue-700">Has a MyPlug Account</div>
                  <div className="text-xs text-gray-500 mt-0.5">Link an existing user account to an employee record.</div>
                </button>
                <button
                  onClick={() => { setCreateMode("no-account"); setCreateStep("confirm"); }}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-purple-500 hover:bg-purple-50 text-left transition-colors group"
                >
                  <UserMinus className="w-6 h-6 text-purple-500 mb-2" />
                  <div className="font-medium text-sm text-gray-900 group-hover:text-purple-700">No Account</div>
                  <div className="text-xs text-gray-500 mt-0.5">For historical or terminated employees with no account.</div>
                </button>
              </div>
            )}

            {/* Step 2a: search user */}
            {createStep === "search-user" && (
              <div className="space-y-4">
                <div>
                  <Label>User Email Address</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      type="email"
                      placeholder="employee@example.com"
                      value={searchEmail}
                      onChange={e => setSearchEmail(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleSearchUser()}
                    />
                    <Button onClick={handleSearchUser} disabled={searchingUser}>
                      {searchingUser ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">The person must already have a MyPlug account. No new accounts will be created.</p>
                </div>
              </div>
            )}

            {/* Step 2b / confirm form */}
            {createStep === "confirm" && (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">

                {/* With-account: show found user card */}
                {createMode === "with-account" && foundUser && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
                    <Check className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <div className="font-medium text-green-800">{foundUser.first_name} {foundUser.last_name}</div>
                      <div className="text-green-700">{foundUser.email}</div>
                      <div className="text-green-600 text-xs capitalize">Account type: {foundUser.user_type}</div>
                    </div>
                  </div>
                )}

                {/* No-account: name fields */}
                {createMode === "no-account" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>First Name *</Label>
                      <Input className="mt-1" placeholder="First name" value={newFirstName} onChange={e => setNewFirstName(e.target.value)} />
                    </div>
                    <div>
                      <Label>Last Name</Label>
                      <Input className="mt-1" placeholder="Last name" value={newLastName} onChange={e => setNewLastName(e.target.value)} />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label>Employee Role *</Label>
                    <Select value={newRole} onValueChange={setNewRole}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select role" /></SelectTrigger>
                      <SelectContent>
                        {EMPLOYEE_ROLES.map(r => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Job Title</Label>
                    <Input className="mt-1" placeholder="e.g. Vendor Manager" value={newJobTitle} onChange={e => setNewJobTitle(e.target.value)} />
                  </div>
                  <div>
                    <Label>Department</Label>
                    <Select value={newDepartment} onValueChange={setNewDepartment}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Employment Type</Label>
                    <Select value={newEmpType} onValueChange={setNewEmpType}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EMPLOYMENT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select value={newStatus} onValueChange={setNewStatus}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Start Date</Label>
                    <Input className="mt-1" type="date" value={newStartDate} onChange={e => setNewStartDate(e.target.value)} />
                  </div>
                  {(newStatus === "terminated" || createMode === "no-account") && (
                    <div>
                      <Label>End Date</Label>
                      <Input className="mt-1" type="date" value={newEndDate} onChange={e => setNewEndDate(e.target.value)} />
                    </div>
                  )}

                  {createMode === "with-account" && (
                    <div>
                      <Label>Phone</Label>
                      <Input className="mt-1" placeholder="+254..." value={newPhone} onChange={e => setNewPhone(e.target.value)} />
                    </div>
                  )}
                </div>

                <div>
                  <Label>Notes</Label>
                  <Textarea className="mt-1" placeholder="Optional notes…" value={newNotes} onChange={e => setNewNotes(e.target.value)} rows={2} />
                </div>
              </div>
            )}

            <DialogFooter className="gap-2">
              {createStep !== "choose-mode" && (
                <Button variant="outline" onClick={() =>
                  createStep === "confirm" && createMode === "with-account" ? setCreateStep("search-user")
                  : createStep === "search-user" ? setCreateStep("choose-mode")
                  : setCreateStep("choose-mode")
                }>Back</Button>
              )}

              {createStep === "search-user" && (
                <Button onClick={handleSearchUser} disabled={!searchEmail.trim() || searchingUser}>
                  {searchingUser ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />Searching…</> : "Search"}
                </Button>
              )}

              {createStep === "confirm" && (
                <Button onClick={handleCreateEmployee} disabled={!newRole || creating} className="bg-blue-600 hover:bg-blue-700">
                  {creating ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />Creating…</> : "Create Employee Record"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Employees",  value: stats.total,      Icon: Users,       color: "text-blue-600 bg-blue-50" },
          { label: "Active",           value: stats.active,     Icon: UserCheck,   color: "text-green-600 bg-green-50" },
          { label: "On Leave",         value: stats.onLeave,    Icon: Calendar,    color: "text-yellow-600 bg-yellow-50" },
          { label: "Executives",       value: stats.executives, Icon: ShieldCheck, color: "text-purple-600 bg-purple-50" },
        ].map(({ label, value, Icon, color }) => (
          <Card key={label} className="border border-gray-200">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xl font-bold text-gray-900">{value}</div>
                <div className="text-xs text-gray-500">{label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main content */}
      <div className="flex gap-6">
        {/* Employee list */}
        <div className={`${selectedEmp ? "w-1/2" : "w-full"} transition-all`}>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input className="pl-9" placeholder="Search name, email, or ID…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>
            <Select value={filterRole} onValueChange={setFilterRole}>
              <SelectTrigger className="w-48">
                <Filter className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {EMPLOYEE_ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label.split(" – ")[0]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <Card className="border border-gray-200">
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                  <Users className="w-10 h-10 mb-2 opacity-30" />
                  <p className="text-sm">No employees found</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="font-medium text-gray-600">Employee</TableHead>
                      <TableHead className="font-medium text-gray-600">ID</TableHead>
                      {!selectedEmp && <TableHead className="font-medium text-gray-600">Role</TableHead>}
                      {!selectedEmp && <TableHead className="font-medium text-gray-600">Dept</TableHead>}
                      <TableHead className="font-medium text-gray-600">Status</TableHead>
                      <TableHead className="font-medium text-gray-600 w-28">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(emp => (
                      <TableRow
                        key={emp.id}
                        className={`cursor-pointer hover:bg-gray-50 transition-colors ${selectedEmp?.id === emp.id ? "bg-blue-50" : ""}`}
                        onClick={() => { setSelectedEmp(emp); fetchAuditLog(emp.id); }}
                      >
                        <TableCell>
                          <div>
                            <div className="font-medium text-gray-900 text-sm flex items-center gap-1.5">
                              {displayName(emp)}
                              {!hasAccount(emp) && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-200 text-gray-500 text-[10px] font-bold cursor-default">?</span>
                                    </TooltipTrigger>
                                    <TooltipContent>No MyPlug account — historical record only</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                            <div className="text-xs text-gray-500">{displayEmail(emp) ?? "No account"}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">{emp.employee_id}</span>
                        </TableCell>
                        {!selectedEmp && <TableCell>{roleBadge(emp.employee_role)}</TableCell>}
                        {!selectedEmp && <TableCell><span className="text-sm text-gray-600">{emp.department ?? "—"}</span></TableCell>}
                        <TableCell>{statusBadge(emp.status)}</TableCell>
                        <TableCell>
                          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                                    onClick={() => { setSelectedEmp(emp); fetchAuditLog(emp.id); }}>
                                    <Eye className="w-3.5 h-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>View Details</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                                    onClick={() => openEditDialog(emp)}>
                                    <Pencil className="w-3.5 h-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit Info</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm" variant="ghost" className="h-7 w-7 p-0"
                                    onClick={() => openStatusDialog(emp)}
                                  >
                                    {emp.status === "active"
                                      ? <UserX className="w-3.5 h-3.5 text-red-400" />
                                      : <UserCheck className="w-3.5 h-3.5 text-green-500" />}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Change Status</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Detail panel */}
        {selectedEmp && (
          <div className="w-1/2">
            <Card className="border border-gray-200">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{displayName(selectedEmp)}</CardTitle>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {displayEmail(selectedEmp) ?? (
                        <span className="italic text-gray-400">No account — historical record</span>
                      )}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setSelectedEmp(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <span className="font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">{selectedEmp.employee_id}</span>
                  {roleBadge(selectedEmp.employee_role)}
                  {statusBadge(selectedEmp.status)}
                  {!hasAccount(selectedEmp) && (
                    <Badge className="bg-gray-100 text-gray-600 border-0 text-xs">No account</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="info">
                  <TabsList className="w-full">
                    <TabsTrigger value="info" className="flex-1">Details</TabsTrigger>
                    <TabsTrigger value="history" className="flex-1">
                      <History className="w-3.5 h-3.5 mr-1" />Audit Log
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="info" className="mt-4 space-y-3">
                    {[
                      { Icon: Briefcase, label: "Job Title",        value: selectedEmp.job_title },
                      { Icon: Building2, label: "Department",       value: selectedEmp.department },
                      { Icon: Users,     label: "Employment Type",  value: selectedEmp.employment_type?.replace("_", " ") },
                      { Icon: Calendar,  label: "Start Date",       value: selectedEmp.start_date ? new Date(selectedEmp.start_date).toLocaleDateString() : null },
                      { Icon: Calendar,  label: "End Date",         value: selectedEmp.end_date   ? new Date(selectedEmp.end_date).toLocaleDateString()   : null },
                      { Icon: Phone,     label: "Phone",            value: selectedEmp.phone },
                    ].filter(row => row.value).map(({ Icon, label, value }) => (
                      <div key={label} className="flex items-start gap-3 text-sm">
                        <Icon className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs text-gray-500">{label}</div>
                          <div className="text-gray-900 capitalize">{value}</div>
                        </div>
                      </div>
                    ))}
                    {selectedEmp.notes && (
                      <div className="p-3 bg-gray-50 rounded border border-gray-200 text-sm text-gray-700">
                        <div className="text-xs text-gray-500 mb-1">Notes</div>
                        {selectedEmp.notes}
                      </div>
                    )}
                    <div className="pt-2 flex gap-2">
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => openEditDialog(selectedEmp)}>
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant={selectedEmp.status === "active" ? "destructive" : "outline"}
                        className="gap-1"
                        onClick={() => openStatusDialog(selectedEmp)}
                      >
                        {selectedEmp.status === "active" ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {selectedEmp.status === "active" ? "Deactivate" : "Change Status"}
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="history" className="mt-4">
                    {auditLoading ? (
                      <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
                    ) : auditLog.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-8">No audit history.</p>
                    ) : (
                      <div className="space-y-2">
                        {auditLog.map(entry => (
                          <div key={entry.id} className="border border-gray-100 rounded-lg p-3 text-sm">
                            <div className="flex justify-between mb-1">
                              <span className="font-medium capitalize text-gray-800">{entry.action.replace(/_/g, " ")}</span>
                              <span className="text-xs text-gray-400">{new Date(entry.created_at).toLocaleString()}</span>
                            </div>
                            {entry.changer && (
                              <div className="text-xs text-gray-500">
                                By {entry.changer.first_name} {entry.changer.last_name} ({entry.changer.email})
                              </div>
                            )}
                            {entry.notes && <div className="text-xs text-gray-600 mt-1 italic">{entry.notes}</div>}
                            {(entry.old_values || entry.new_values) && (
                              <div className="mt-2 flex gap-2 flex-wrap text-xs font-mono">
                                {entry.old_values && (
                                  <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded">{JSON.stringify(entry.old_values)}</span>
                                )}
                                {entry.new_values && (
                                  <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded">{JSON.stringify(entry.new_values)}</span>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Status Change Dialog */}
      <Dialog open={!!statusDialog} onOpenChange={open => !open && setStatusDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change Employee Status</DialogTitle>
            <DialogDescription>{statusDialog ? displayName(statusDialog) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>New Status</Label>
              <Select value={chgStatus} onValueChange={setChgStatus}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {(chgStatus === "suspended" || chgStatus === "terminated") && (
              <div className="p-3 bg-orange-50 border border-orange-200 rounded text-sm text-orange-800">
                <AlertCircle className="w-4 h-4 inline mr-1" />
                {chgStatus === "terminated"
                  ? "This will deactivate their admin dashboard access permanently."
                  : "This will suspend their admin dashboard access."}
              </div>
            )}
            <div>
              <Label>Reason / Note (optional)</Label>
              <Textarea className="mt-1" placeholder="For the audit log…" value={chgNote} onChange={e => setChgNote(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialog(null)}>Cancel</Button>
            <Button onClick={handleUpdateStatus} disabled={savingStatus || !chgStatus}>
              {savingStatus ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />Saving…</> : "Update Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editDialog} onOpenChange={open => !open && setEditDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Employee Details</DialogTitle>
            <DialogDescription>{editDialog ? displayName(editDialog) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {/* Name fields — only shown for account-less employees */}
            {editDialog && !hasAccount(editDialog) && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>First Name</Label>
                  <Input className="mt-1" value={editFirstName} onChange={e => setEditFirstName(e.target.value)} />
                </div>
                <div>
                  <Label>Last Name</Label>
                  <Input className="mt-1" value={editLastName} onChange={e => setEditLastName(e.target.value)} />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Job Title</Label>
                <Input className="mt-1" value={editJobTitle} onChange={e => setEditJobTitle(e.target.value)} />
              </div>
              <div>
                <Label>Department</Label>
                <Select value={editDept} onValueChange={setEditDept}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Employment Type</Label>
                <Select value={editEmpType} onValueChange={setEditEmpType}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {editDialog && hasAccount(editDialog) && (
                <div>
                  <Label>Phone</Label>
                  <Input className="mt-1" value={editPhone} onChange={e => setEditPhone(e.target.value)} />
                </div>
              )}
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea className="mt-1" value={editNotes} onChange={e => setEditNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(null)}>Cancel</Button>
            <Button onClick={handleSaveEdit} disabled={savingEdit}>
              {savingEdit ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />Saving…</> : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmployeeManagement;
