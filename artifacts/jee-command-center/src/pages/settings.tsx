import { useState, useRef } from "react";
import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Settings2, Download, Upload, Swords } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL || "/";

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [monthlyMin, setMonthlyMin] = useState("");
  const [monthlyMax, setMonthlyMax] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleThemeChange = (val: string) => {
    if (!settings) return;
    updateSettings.mutate(
      { data: { theme: val as any } },
      { onSuccess: (d) => { qc.setQueryData(getGetSettingsQueryKey(), d); } }
    );
  };

  const handleSidebarChange = (checked: boolean) => {
    if (!settings) return;
    updateSettings.mutate(
      { data: { sidebarCollapsed: checked } },
      { onSuccess: (d) => { qc.setQueryData(getGetSettingsQueryKey(), d); } }
    );
  };

  const handleSaveElo = () => {
    const min = Number(monthlyMin);
    const max = Number(monthlyMax);
    if (!min || !max) { toast({ title: "Enter valid ELO values", variant: "destructive" }); return; }
    updateSettings.mutate(
      { data: { monthlyEloMinTarget: min, monthlyEloMaxTarget: max } as any },
      {
        onSuccess: (d) => {
          qc.setQueryData(getGetSettingsQueryKey(), d);
          qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
          setMonthlyMin(""); setMonthlyMax("");
          toast({ title: "ELO targets saved!" });
        }
      }
    );
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const apiBase = BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${apiBase}/api/export`);
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jee-command-backup-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Data exported!", description: "Backup file downloaded." });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const apiBase = BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${apiBase}/api/import-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Import failed");
      qc.invalidateQueries();
      toast({ title: "Data imported!", description: "All data has been restored." });
    } catch {
      toast({ title: "Import failed", description: "Invalid backup file.", variant: "destructive" });
    } finally {
      setIsImporting(false);
    }
  };

  if (isLoading) return <Skeleton className="w-full h-[400px]" />;
  if (!settings) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Appearance */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4 w-4 text-primary" />
            Appearance
          </CardTitle>
          <CardDescription>Customize the look and feel of your command center.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Theme</Label>
              <p className="text-sm text-muted-foreground">Select your preferred terminal theme.</p>
            </div>
            <Select value={settings.theme} onValueChange={handleThemeChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select theme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark (Default)</SelectItem>
                <SelectItem value="amoled">AMOLED</SelectItem>
                <SelectItem value="cyberpunk">Cyberpunk</SelectItem>
                <SelectItem value="nord">Nord</SelectItem>
                <SelectItem value="dracula">Dracula</SelectItem>
                <SelectItem value="light">Light</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Collapse Sidebar</Label>
              <p className="text-sm text-muted-foreground">Minimize the sidebar to save screen space.</p>
            </div>
            <Switch checked={settings.sidebarCollapsed} onCheckedChange={handleSidebarChange} />
          </div>
        </CardContent>
      </Card>

      {/* ELO Targets */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Swords className="h-4 w-4 text-primary" />
            Monthly ELO Targets
          </CardTitle>
          <CardDescription>
            Current ELO: <span className="font-mono font-bold text-primary">{(settings as any).currentElo ?? 1200}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Minimum Target</Label>
              <Input type="number" min={100} step={50}
                placeholder={String((settings as any).monthlyEloMinTarget ?? 1100)}
                value={monthlyMin}
                onChange={e => setMonthlyMin(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Warning shown below this</p>
            </div>
            <div className="space-y-2">
              <Label>Maximum Target</Label>
              <Input type="number" min={100} step={50}
                placeholder={String((settings as any).monthlyEloMaxTarget ?? 1500)}
                value={monthlyMax}
                onChange={e => setMonthlyMax(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Goal to aim for this month</p>
            </div>
          </div>
          <Button onClick={handleSaveElo} disabled={updateSettings.isPending || (!monthlyMin && !monthlyMax)}>
            {updateSettings.isPending ? "Saving..." : "Save ELO Targets"}
          </Button>
        </CardContent>
      </Card>

      {/* Export / Import */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Download className="h-4 w-4 text-primary" />
            Export & Import Data
          </CardTitle>
          <CardDescription>
            Backup all your data (lectures, revisions, formulas, ELO history, calendar tasks) as a JSON file.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <Button onClick={handleExport} disabled={isExporting} className="flex-1">
              <Download className="h-4 w-4 mr-2" />
              {isExporting ? "Exporting..." : "Export Backup"}
            </Button>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isImporting} className="flex-1">
              <Upload className="h-4 w-4 mr-2" />
              {isImporting ? "Importing..." : "Import Backup"}
            </Button>
          </div>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden"
            onChange={e => { if (e.target.files?.[0]) handleImportFile(e.target.files[0]); }} />
          <p className="text-xs text-muted-foreground">
            ⚠️ Importing will overwrite all existing data. Export first as a backup.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
