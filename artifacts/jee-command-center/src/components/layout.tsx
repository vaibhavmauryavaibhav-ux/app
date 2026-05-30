import { Link, useLocation } from "wouter";
import { useGetSettings } from "@workspace/api-client-react";
import { 
  LayoutDashboard, 
  Calendar, 
  Upload, 
  Atom, 
  TestTube, 
  FunctionSquare, 
  Repeat, 
  BarChart2, 
  LibrarySquare, 
  BookOpen, 
  HelpCircle, 
  Settings 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/daily", label: "Daily Command", icon: Calendar },
  { href: "/import", label: "Import Lectures", icon: Upload },
  { href: "/subject/1", label: "Physics", icon: Atom },
  { href: "/subject/2", label: "Chemistry", icon: TestTube },
  { href: "/subject/3", label: "Mathematics", icon: FunctionSquare },
  { href: "/revisions", label: "Revisions", icon: Repeat },
  { href: "/analytics", label: "Analytics", icon: BarChart2 },
  { href: "/backlog", label: "Backlog", icon: LibrarySquare },
  { href: "/formulas", label: "Formulas", icon: BookOpen },
  { href: "/questions", label: "Questions", icon: HelpCircle },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: settings } = useGetSettings();
  
  const collapsed = settings?.sidebarCollapsed || false;

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Sidebar */}
      <aside 
        className={cn(
          "flex flex-col border-r border-border bg-card transition-all duration-300",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div className="flex items-center justify-center h-16 border-b border-border">
          {collapsed ? (
            <span className="font-bold text-xl text-primary font-mono tracking-tighter">JC</span>
          ) : (
            <span className="font-bold text-xl text-primary font-mono tracking-tighter uppercase">JEE Command</span>
          )}
        </div>
        
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors text-sm font-medium",
                    isActive 
                      ? "bg-primary/10 text-primary" 
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </div>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-16 border-b border-border flex items-center px-6 bg-card shrink-0">
          <h1 className="text-lg font-semibold font-mono">
            {NAV_ITEMS.find(n => n.href === location)?.label || "Command Center"}
          </h1>
        </header>
        <div className="flex-1 overflow-y-auto p-6 bg-background">
          {children}
        </div>
      </main>
    </div>
  );
}
