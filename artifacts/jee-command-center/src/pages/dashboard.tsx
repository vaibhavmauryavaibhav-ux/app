import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, Clock, BookOpen, Repeat, Flame, CheckCircle, AlertTriangle, TrendingUp } from "lucide-react";

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: {
      queryKey: getGetDashboardSummaryQueryKey()
    }
  });

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-[200px] w-full" /><Skeleton className="h-[400px] w-full" /></div>;
  }

  if (!summary) return null;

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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
