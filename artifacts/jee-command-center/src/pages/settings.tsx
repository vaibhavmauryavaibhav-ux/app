import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
const SettingsTheme = {
  dark: "dark",
  amoled: "amoled",
  cyberpunk: "cyberpunk",
  nord: "nord",
  dracula: "dracula",
  light: "light",
} as const;
type SettingsInputTheme = keyof typeof SettingsTheme;

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() }
  });
  
  const updateSettings = useUpdateSettings();

  const handleThemeChange = (val: string) => {
    if (!settings) return;
    updateSettings.mutate(
      { data: { theme: val as SettingsInputTheme } },
      {
        onSuccess: (newSettings) => {
          queryClient.setQueryData(getGetSettingsQueryKey(), newSettings);
        }
      }
    );
  };

  const handleSidebarChange = (checked: boolean) => {
    if (!settings) return;
    updateSettings.mutate(
      { data: { sidebarCollapsed: checked } },
      {
        onSuccess: (newSettings) => {
          queryClient.setQueryData(getGetSettingsQueryKey(), newSettings);
        }
      }
    );
  };

  if (isLoading) return <Skeleton className="w-full h-[400px]" />;
  if (!settings) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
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
                <SelectItem value={SettingsTheme.dark}>Dark (Default)</SelectItem>
                <SelectItem value={SettingsTheme.amoled}>AMOLED</SelectItem>
                <SelectItem value={SettingsTheme.cyberpunk}>Cyberpunk</SelectItem>
                <SelectItem value={SettingsTheme.nord}>Nord</SelectItem>
                <SelectItem value={SettingsTheme.dracula}>Dracula</SelectItem>
                <SelectItem value={SettingsTheme.light}>Light</SelectItem>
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
    </div>
  );
}
