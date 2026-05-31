import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import { ThemeProvider } from "@/components/theme-provider";

import Dashboard from "@/pages/dashboard";
import Daily from "@/pages/daily";
import Import from "@/pages/import";
import SubjectDashboard from "@/pages/subject";
import ChapterDetail from "@/pages/chapter";
import Revisions from "@/pages/revisions";
import Analytics from "@/pages/analytics";
import Backlog from "@/pages/backlog";
import Formulas from "@/pages/formulas";
import Questions from "@/pages/questions";
import Settings from "@/pages/settings";
import Calendar from "@/pages/calendar";
import Elo from "@/pages/elo";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/daily" component={Daily} />
        <Route path="/import" component={Import} />
        <Route path="/subject/:subjectId" component={SubjectDashboard} />
        <Route path="/chapter/:chapterId" component={ChapterDetail} />
        <Route path="/revisions" component={Revisions} />
        <Route path="/analytics" component={Analytics} />
        <Route path="/backlog" component={Backlog} />
        <Route path="/formulas" component={Formulas} />
        <Route path="/questions" component={Questions} />
        <Route path="/settings" component={Settings} />
        <Route path="/calendar" component={Calendar} />
        <Route path="/elo" component={Elo} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
