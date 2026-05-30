import { useEffect } from "react";
import { useGetSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data: settings } = useGetSettings({
    query: {
      queryKey: getGetSettingsQueryKey(),
    }
  });

  useEffect(() => {
    const theme = settings?.theme || "dark";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.className = theme === "light" ? "" : "dark";
  }, [settings?.theme]);

  return <>{children}</>;
}
