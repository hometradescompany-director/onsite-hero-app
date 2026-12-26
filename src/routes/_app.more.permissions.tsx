// Mr Permissions — admin hub.
// Tabs: Roles · Matrix · Assignments · Approvals · Audit · AI Settings.
// All writes go through the permissions service; nothing edits DB tables directly.
// Future: command palette + AI assistant will consume the same functions.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Shield, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import {
  listPermissions, listRolePermissions, listApprovalRequests,
  listPermissionAudit, toggleRolePermission,
  approveRequest, rejectRequest,
} from "@/modules/permissions";
import { ALL_ROLES, type AppRole, type PermissionRow, type RolePermissionRow } from "@/modules/permissions/types";

export const Route = createFileRoute("/_app/more/permissions")({
  head: () => pageHead("Permissions", "Roles, capabilities and who holds them in Atlas."), component: PermissionsHub });

function PermissionsHub() {
  return (
    <div>
      <PageHeader
        title="Mr Permissions"
        subtitle="Universal role · permission · approval spine"
      />
      <div className="px-4 pt-4 pb-24">
        <Tabs defaultValue="matrix">
          <TabsList className="w-full grid grid-cols-3 gap-1 h-auto p-1 mb-3">
            <TabsTrigger value="matrix">Matrix</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
            <TabsTrigger value="audit">Audit</TabsTrigger>
          </TabsList>
          <TabsContent value="matrix"><MatrixTab /></TabsContent>
          <TabsContent value="approvals"><ApprovalsTab /></TabsContent>
          <TabsContent value="audit"><AuditTab /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ---- Matrix -----------------------------------------------------------

function MatrixTab() {
  const qc = useQueryClient();
  const perms = useServerFn(listPermissions);
  const rp = useServerFn(listRolePermissions);
  const toggle = useServerFn(toggleRolePermission);
  const [filter, setFilter] = useState("");
  const [module, setModule] = useState<string>("all");

  const permsQ = useQuery({ queryKey: ["perms"], queryFn: () => perms() });
  const rpQ = useQuery({ queryKey: ["role_perms"], queryFn: () => rp() });

  const modules = useMemo(() => {
    const s = new Set<string>(); permsQ.data?.forEach((p) => s.add(p.module));
    return ["all", ...Array.from(s).sort()];
  }, [permsQ.data]);

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return (permsQ.data ?? []).filter((p) =>
      (module === "all" || p.module === module) &&
      (!q || p.key.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q))
    );
  }, [permsQ.data, filter, module]);

  const grantMap = useMemo(() => {
    const m = new Map<string, RolePermissionRow>();
    (rpQ.data ?? []).forEach((r) => m.set(`${r.role}|${r.permission_id}`, r));
    return m;
  }, [rpQ.data]);

  async function onToggle(p: PermissionRow, role: AppRole, granted: boolean) {
    try {
      await toggle({ data: { role, permission_id: p.id, grant: !granted } });
      toast.success(`${role}: ${p.key} ${granted ? "revoked" : "granted"}`);
      qc.invalidateQueries({ queryKey: ["role_perms"] });
    } catch (e: any) { toast.error(e.message ?? "Failed"); }
  }

  if (permsQ.isLoading || rpQ.isLoading) return <div className="p-6 text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin"/>Loading…</div>;

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 bg-background pb-2 flex flex-col gap-2">
        <Input placeholder="Filter permissions…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="flex flex-wrap gap-1">
          {modules.map((m) => (
            <button key={m} onClick={() => setModule(m)}
              className={`text-[11px] px-2 py-1 rounded-md border ${module===m?"bg-primary text-primary-foreground border-primary":"border-border"}`}>{m}</button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto surface rounded-2xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10 min-w-[220px]">Permission</TableHead>
              {ALL_ROLES.map((r) => (
                <TableHead key={r} className="text-center text-[10px] uppercase tracking-wider">{r}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="sticky left-0 bg-background z-10">
                  <div className="font-medium text-sm">{p.key}</div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Badge variant="outline" className="text-[9px] py-0 px-1">{p.risk_level}</Badge>
                    {p.requires_approval && <Badge variant="secondary" className="text-[9px] py-0 px-1">approval</Badge>}
                  </div>
                </TableCell>
                {ALL_ROLES.map((role) => {
                  const rp = grantMap.get(`${role}|${p.id}`);
                  const granted = !!rp;
                  const needsApproval = rp?.requires_approval ?? p.requires_approval;
                  return (
                    <TableCell key={role} className="text-center">
                      <button
                        onClick={() => onToggle(p, role, granted)}
                        aria-label={`${granted ? "Revoke" : "Grant"} ${p.key} for ${role}`}
                        title={granted ? (needsApproval ? "Allowed — approval required" : "Allowed") : "Denied"}
                        className={`h-6 w-6 rounded-md border text-xs ${
                          granted
                            ? needsApproval
                              ? "bg-yellow-500/20 border-yellow-500 text-yellow-700"
                              : "bg-emerald-500/20 border-emerald-500 text-emerald-700"
                            : "bg-muted border-border text-muted-foreground"
                        }`}
                      >{granted ? (needsApproval ? "!" : "✓") : "·"}</button>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="text-[11px] text-muted-foreground px-1">
        ✓ allowed · ! approval required · · denied. Click a cell to toggle. Owner always allowed.
      </div>
    </div>
  );
}

// ---- Approvals inbox --------------------------------------------------

function ApprovalsTab() {
  const qc = useQueryClient();
  const list = useServerFn(listApprovalRequests);
  const approve = useServerFn(approveRequest);
  const reject = useServerFn(rejectRequest);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const q = useQuery({ queryKey: ["approvals", status], queryFn: () => list({ data: { status } }) });

  async function decide(id: string, kind: "approve" | "reject") {
    try {
      if (kind === "approve") await approve({ data: { request_id: id } });
      else await reject({ data: { request_id: id, reason: "denied" } });
      toast.success(kind === "approve" ? "Approved" : "Rejected");
      qc.invalidateQueries({ queryKey: ["approvals"] });
    } catch (e: any) { toast.error(e.message ?? "Failed"); }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-1">
        {(["pending","approved","rejected"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`text-[11px] px-3 py-1.5 rounded-md border ${status===s?"bg-primary text-primary-foreground border-primary":"border-border"}`}>{s}</button>
        ))}
      </div>
      {q.isLoading && <div className="text-sm text-muted-foreground">Loading…</div>}
      {q.data?.length === 0 && (
        <div className="surface rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
          <Shield className="h-8 w-8 mx-auto mb-2 opacity-40"/>No {status} requests.
        </div>
      )}
      <div className="space-y-2">
        {q.data?.map((r) => (
          <div key={r.id} className="surface rounded-2xl border border-border p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium text-sm truncate">{r.permission_key}</div>
                <div className="text-[11px] text-muted-foreground">
                  {r.entity_type ?? "—"} · {new Date(r.requested_at).toLocaleString()}
                </div>
                {r.request_reason && <div className="text-xs mt-1">{r.request_reason}</div>}
              </div>
              {r.status === "pending" ? (
                <div className="flex gap-1">
                  <Button size="sm" onClick={() => decide(r.id, "approve")}><CheckCircle2 className="h-4 w-4"/></Button>
                  <Button size="sm" variant="outline" onClick={() => decide(r.id, "reject")}><XCircle className="h-4 w-4"/></Button>
                </div>
              ) : (
                <Badge variant={r.status === "approved" ? "default" : "secondary"}>{r.status}</Badge>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Audit log --------------------------------------------------------

function AuditTab() {
  const list = useServerFn(listPermissionAudit);
  const q = useQuery({ queryKey: ["perm_audit"], queryFn: () => list() });
  if (q.isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!q.data?.length) return (
    <div className="surface rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
      No audited checks yet.
    </div>
  );
  return (
    <div className="surface rounded-2xl border border-border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Permission</TableHead>
            <TableHead>Entity</TableHead>
            <TableHead>Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {q.data.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="text-[11px]">{new Date(r.checked_at).toLocaleString()}</TableCell>
              <TableCell className="text-xs font-medium">{r.permission_key}</TableCell>
              <TableCell className="text-[11px] text-muted-foreground">{r.entity_type ?? "—"}</TableCell>
              <TableCell>
                <Badge variant={r.allowed ? "default" : "destructive"} className="text-[10px]">
                  {r.allowed ? "allowed" : "denied"}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
