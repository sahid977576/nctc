import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Monitor, Smartphone, Tablet, Download, Search, AlertTriangle } from "lucide-react";
import jsPDF from "jspdf";

const AdminLoginActivity = () => {
  const { profile } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDevice, setFilterDevice] = useState("all");
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const perPage = 50;

  useEffect(() => { fetchLogs(); }, []);

  const fetchLogs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("login_logs")
      .select("*, profile:profile_id(full_name, email)")
      .order("login_time", { ascending: false })
      .limit(500);
    setLogs(data || []);
    setFilteredLogs(data || []);
    setLoading(false);
  };

  useEffect(() => {
    let result = logs;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      result = result.filter((l) =>
        (l.profile as any)?.full_name?.toLowerCase().includes(s) ||
        (l.profile as any)?.email?.toLowerCase().includes(s) ||
        l.ip_address?.includes(s) ||
        l.location?.toLowerCase().includes(s)
      );
    }
    if (filterDevice !== "all") result = result.filter((l) => l.device?.toLowerCase().includes(filterDevice));
    setFilteredLogs(result);
    setPage(0);
  }, [searchTerm, filterDevice, logs]);

  const paged = filteredLogs.slice(page * perPage, (page + 1) * perPage);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paged.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paged.map((l) => l.id)));
    }
  };

  const getExportData = (mode: "all" | "selected") => {
    if (mode === "selected" && selectedIds.size > 0) {
      return filteredLogs.filter((l) => selectedIds.has(l.id));
    }
    return filteredLogs;
  };

  const DeviceIcon = ({ device }: { device: string }) => {
    if (device?.toLowerCase().includes("mobile")) return <Smartphone className="w-4 h-4" />;
    if (device?.toLowerCase().includes("tablet")) return <Tablet className="w-4 h-4" />;
    return <Monitor className="w-4 h-4" />;
  };

  const exportPDF = (mode: "all" | "selected") => {
    const data = getExportData(mode);
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text("NCTC Login Activity Report", 14, 15);
    doc.setFontSize(8);
    doc.text(`Generated: ${new Date().toLocaleString("en-IN")} | Records: ${data.length}`, 14, 22);

    let y = 30;
    doc.setFontSize(7);
    const headers = ["User", "Email", "IP", "Device", "Browser", "OS", "Location", "Time", "New Dev", "New IP"];
    headers.forEach((h, i) => doc.text(h, 14 + i * 28, y));
    y += 6;

    data.slice(0, 200).forEach((l) => {
      if (y > 190) { doc.addPage(); y = 15; }
      const row = [
        (l.profile as any)?.full_name?.substring(0, 12) || "",
        (l.profile as any)?.email?.substring(0, 15) || "",
        l.ip_address?.substring(0, 15) || "",
        l.device?.substring(0, 10) || "",
        l.browser?.substring(0, 10) || "",
        l.os?.substring(0, 10) || "",
        l.location?.substring(0, 12) || "",
        new Date(l.login_time).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
        l.is_new_device ? "Yes" : "No",
        l.is_new_ip ? "Yes" : "No",
      ];
      row.forEach((cell, i) => doc.text(cell, 14 + i * 28, y));
      y += 5;
    });

    doc.save(`login_activity_${mode}.pdf`);
  };

  const exportCSV = (mode: "all" | "selected") => {
    const data = getExportData(mode);
    const headers = "User,Email,IP,Device,Browser,OS,Location,Time,New Device,New IP\n";
    const rows = data.map((l) =>
      `"${(l.profile as any)?.full_name || ""}","${(l.profile as any)?.email || ""}","${l.ip_address || ""}","${l.device || ""}","${l.browser || ""}","${l.os || ""}","${l.location || ""}","${new Date(l.login_time).toLocaleString("en-IN")}","${l.is_new_device}","${l.is_new_ip}"`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `login_activity_${mode}.csv`;
    a.click();
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div><h1 className="text-2xl font-display font-bold">Login Activity</h1><p className="text-muted-foreground">Monitor user login history and security</p></div>
          <div className="flex gap-2 flex-wrap">
            {selectedIds.size > 0 && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportPDF("selected")}><Download className="w-4 h-4 mr-1" /> Selected PDF ({selectedIds.size})</Button>
                <Button variant="outline" size="sm" onClick={() => exportCSV("selected")}><Download className="w-4 h-4 mr-1" /> Selected CSV ({selectedIds.size})</Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => exportPDF("all")}><Download className="w-4 h-4 mr-1" /> All PDF</Button>
            <Button variant="outline" size="sm" onClick={() => exportCSV("all")}><Download className="w-4 h-4 mr-1" /> All CSV</Button>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search by name, email, IP..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" /></div>
          <Select value={filterDevice} onValueChange={setFilterDevice}><SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Devices</SelectItem><SelectItem value="mobile">Mobile</SelectItem><SelectItem value="desktop">Desktop</SelectItem><SelectItem value="tablet">Tablet</SelectItem></SelectContent></Select>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><Checkbox checked={paged.length > 0 && selectedIds.size === paged.length} onCheckedChange={toggleSelectAll} /></TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Browser / OS</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Flags</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
                ) : paged.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No login logs found</TableCell></TableRow>
                ) : paged.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell><Checkbox checked={selectedIds.has(log.id)} onCheckedChange={() => toggleSelect(log.id)} /></TableCell>
                    <TableCell>
                      <div><p className="font-medium text-sm">{(log.profile as any)?.full_name || "Unknown"}</p><p className="text-xs text-muted-foreground">{(log.profile as any)?.email}</p></div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{log.ip_address || "N/A"}</TableCell>
                    <TableCell><div className="flex items-center gap-1"><DeviceIcon device={log.device || ""} /><span className="text-xs">{log.device || "Unknown"}</span></div></TableCell>
                    <TableCell><p className="text-xs">{log.browser}</p><p className="text-xs text-muted-foreground">{log.os}</p></TableCell>
                    <TableCell className="text-xs">{log.location || "Unknown"}</TableCell>
                    <TableCell className="text-xs">{new Date(log.login_time).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {log.is_new_device && <Badge variant="outline" className="text-[10px]"><AlertTriangle className="w-3 h-3 mr-0.5" />New Device</Badge>}
                        {log.is_new_ip && <Badge variant="outline" className="text-[10px]"><AlertTriangle className="w-3 h-3 mr-0.5" />New IP</Badge>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {filteredLogs.length > perPage && (
          <div className="flex justify-center gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span className="text-sm py-2">Page {page + 1} of {Math.ceil(filteredLogs.length / perPage)}</span>
            <Button variant="outline" size="sm" disabled={(page + 1) * perPage >= filteredLogs.length} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminLoginActivity;
