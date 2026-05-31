import { useGetDashboardSummary, useGetSettings, useGetEloSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Target, Clock, BookOpen, Repeat, Flame, CheckCircle, AlertTriangle, TrendingUp, Swords } from "lucide-react";
import { useLocation } from "wouter";

function EloTier(elo: number) {
  if (elo >= 2000) return { label: "Grandmaster", color: "#f59e0b" };
  if (elo >= 1800) return { label: "Master", color: "#8b5cf6" };
  if (elo >= 1600) return { label: "Diamond", color: "#3b82f6" };
  if (elo >= 1400) return { label: "Platinum", color: "#14b8a6" };
  if (elo >= 1200) return { label: "Gold", color: "#eab308" };
  if (elo >= 1000) return { label: "Silver", color: "#94a3b8" };
  return { label: "Bronze", color: "#b45309" };
}

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });
  const { data: settings } = useGetSettings();
  const { data: eloData } = useGetEloSummary();
  const [, navigate] = useLocation();

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-[200px] w-full" /><Skeleton className="h-[400px] w-full" /></div>;
  }

  if (!summary) return null;

  const elo = settings?.currentElo ?? 1200;
  const tier = EloTier(elo);
  const minTarget = settings?.monthlyEloMinTarget ?? 1100;
  const maxTarget = settings?.monthlyEloMaxTarget ?? 1500;
  const eloProgress = Math.min(100, Math.max(0, ((elo - minTarget) / (maxTarget - minTarget)) * 100));

  const stats = [
    { title: "Overall Completion", value: `${summary.overallCompletionPercent.toFixed(1)}%`, icon: Target, desc: "JEE Readiness" },
    { title: "Lectures Done", value: `${summary.completedLectures} / ${summary.totalLectures}`, icon: BookOpen, desc: `${summary.remainingLectures} remaining` },
    { title: "Hours Studied", value: `${summary.studiedHours}h`, icon: Clock, desc: `${summary.remainingHours}h remaining` },
    { title: "Due Revisions", value: summary.totalRevisionsdue, icon: Repeat, desc: "Need attention" },
    { title: "Study Streak", value: `${summary.studyStreakDays} Days`, icon: Flame, desc: "Keep it up!" },
    { title: "Today's Tasks", value: summary.todayTasksCount, icon: CheckCircle, desc: "To complete today" },
    { title: "Backlog Items", value: summary.backlogCount, icon: AlertTriangle, desc: "Pending tasks" },
    { title: "Readiness Score", value: summary.jeeReadinessScore, icon: TrendingUp, desc: "Out of 100" },
  ];

  return (
    <div className="space-y-6">
      {/* ELO Banner */}
      <Card className="bg-card cursor-pointer hover:bg-secondary/20 transition-colors" onClick={() => navigate("/elo")}>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Swords className="h-8 w-8" style={{ color: tier.color }} />
              <div>
                <div className="text-2xl font-black font-mono" style={{ color: tier.color }}>{elo}</div>
                <Badge className="text-xs" style={{ backgroundColor: tier.color + "33", color: tier.color, border: `1px solid ${tier.color}66` }}>
                  {tier.label}
                </Badge>
              </div>
            </div>
            <div className="flex-1 min-w-[200px] space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Monthly Min: <span className="text-red-400 font-mono">{minTarget}</span></span>
                <span>Monthly Max: <span className="text-green-400 font-mono">{maxTarget}</span></span>
              </div>
              <Progress value={eloProgress} className="h-2" />
              <div className={`text-xs text-center ${elo >= maxTarget ? "text-green-400" : elo >= minTarget ? "text-yellow-400" : "text-red-400"}`}>
                {elo >= maxTarget ? "🏆 Max target reached!" :
                 elo >= minTarget ? `On track — ${maxTarget - elo} to max target` :
                 `⚠️ ${minTarget - elo} below min target — log today's activity!`}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <Card key={i} className="bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{stat.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-card">
          <CardHeader>
            <CardTitle>Subject Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {summary.subjectBreakdown?.map((subject) => (
              <div key={subject.subjectId} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium" style={{ color: subject.color }}>{subject.name}</span>
                  <span className="font-mono">{subject.completionPercent.toFixed(1)}%</span>
                </div>
                <Progress value={subject.completionPercent} className="h-2" />
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>{subject.completedLectures}/{subject.totalLectures} Lectures</span>
                  <span>{subject.studiedHours}h Studied</span>
                  {subject.backlogCount !== undefined && <span>{subject.backlogCount} Backlog</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Quick Insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-secondary/50 border border-border">
              <div className="text-sm text-muted-foreground mb-1">Expected Completion</div>
              <div className="text-lg font-mono">{summary.expectedCompletionDate ? new Date(summary.expectedCompletionDate).toLocaleDateString() : "N/A"}</div>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50 border border-border">
              <div className="text-sm text-muted-foreground mb-1">Avg Hours / Day</div>
              <div className="text-lg font-mono">{summary.avgHoursPerDay.toFixed(1)}h</div>
            </div>
            {eloData && eloData.history.length > 0 && (
              <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                <div className="text-sm text-muted-foreground mb-2">Recent ELO Changes</div>
                {eloData.history.slice(0, 3).map((h, i) => (
                  <div key={i} className="flex justify-between text-xs font-mono">
                    <span className="text-muted-foreground">{h.date}</span>
                    <span className={h.delta >= 0 ? "text-green-400" : "text-red-400"}>
                      {h.delta >= 0 ? "+" : ""}{h.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
