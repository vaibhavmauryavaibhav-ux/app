import { useState } from "react";
import { useGetAnalytics } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { TrendingUp, Clock, Repeat, Calendar } from "lucide-react";

type Period = "week" | "month" | "all";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function HeatmapCell({ count }: { count: number }) {
  const intensity = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
  const colors = ["bg-secondary/40", "bg-green-900/60", "bg-green-700/70", "bg-green-500/80", "bg-green-400"];
  return <div className={`w-3 h-3 rounded-sm ${colors[intensity]}`} title={`${count} activities`} />;
}

export default function Analytics() {
  const [period, setPeriod] = useState<Period>("month");

  const { data, isLoading } = useGetAnalytics({ period });

  if (isLoading) return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => <Skeleton key={i} className="h-52 w-full" />)}
    </div>
  );

  const d = data;
  if (!d) return null;

  const formatDate = (s: string) => {
    const dt = new Date(s);
    return period === "all"
      ? dt.toLocaleDateString("en-IN", { month: "short" })
      : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };

  // Build heatmap grid (52 weeks x 7 days)
  const heatmapMap = new Map<string, number>();
  (d.heatmapData ?? []).forEach((h: any) => heatmapMap.set(h.date, h.count));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const gridStart = new Date(today);
  gridStart.setDate(gridStart.getDate() - 363);
  const gridCells: Array<{ date: string; count: number }> = [];
  for (let i = 0; i < 364; i++) {
    const d2 = new Date(gridStart);
    d2.setDate(d2.getDate() + i);
    const ds = d2.toISOString().split("T")[0];
    gridCells.push({ date: ds, count: heatmapMap.get(ds) ?? 0 });
  }
  const weeks: Array<Array<{ date: string; count: number }>> = [];
  for (let w = 0; w < 52; w++) {
    weeks.push(gridCells.slice(w * 7, w * 7 + 7));
  }

  return (
    <div className="space-y-6">
      {/* Period selector */}
      <div className="flex gap-2">
        {(["week", "month", "all"] as Period[]).map(p => (
          <Button key={p} variant={period === p ? "default" : "outline"} size="sm"
            onClick={() => setPeriod(p)} className="capitalize font-mono text-xs">
            {p === "all" ? "All Time" : p}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lecture completion trend */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Cumulative Lectures Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={d.lectureCompletionTrend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickFormatter={formatDate} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} labelFormatter={formatDate} />
                <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Study hours trend */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-400" />
              Daily Study Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={d.studyHoursTrend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickFormatter={formatDate} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} labelFormatter={formatDate} />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Revisions trend */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Repeat className="h-4 w-4 text-yellow-400" />
              Daily Revisions Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={d.revisionTrend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickFormatter={formatDate} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} labelFormatter={formatDate} />
                <Bar dataKey="value" fill="#eab308" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Weekly progress */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4 text-green-400" />
              Weekly Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={(d.weeklyProgress ?? []).slice(-8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="week" tickFormatter={s => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} />
                <Bar dataKey="lecturesCompleted" name="Lectures" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} />
                <Bar dataKey="revisionsCompleted" name="Revisions" fill="#eab308" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Activity heatmap */}
      <Card className="bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4 text-green-400" />
            Activity Heatmap (Last Year)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-1 overflow-x-auto pb-2">
            <div className="flex flex-col gap-1 mr-1 shrink-0">
              {WEEK_DAYS.map(day => (
                <div key={day} className="h-3 text-[9px] text-muted-foreground leading-none flex items-center">{day[0]}</div>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1 shrink-0">
                {week.map((cell, di) => (
                  <HeatmapCell key={di} count={cell.count} />
                ))}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
            <span>Less</span>
            {[0,1,2,3,4].map(i => <HeatmapCell key={i} count={[0,1,3,7,12][i]} />)}
            <span>More</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
