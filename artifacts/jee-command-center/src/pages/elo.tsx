import { useState } from "react";
import { useGetEloSummary, useSubmitDailyLog, useGetDailyLog, getGetEloSummaryQueryKey, getGetDailyLogQueryKey, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Swords, TrendingUp, TrendingDown, Minus, Moon, Dumbbell, Brain, BookOpen, FlameKindling, Target } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

function EloTier(elo: number) {
  if (elo >= 2000) return { label: "Grandmaster", color: "#f59e0b", bg: "bg-yellow-500/10 border-yellow-500/30" };
  if (elo >= 1800) return { label: "Master", color: "#8b5cf6", bg: "bg-purple-500/10 border-purple-500/30" };
  if (elo >= 1600) return { label: "Diamond", color: "#3b82f6", bg: "bg-blue-500/10 border-blue-500/30" };
  if (elo >= 1400) return { label: "Platinum", color: "#14b8a6", bg: "bg-teal-500/10 border-teal-500/30" };
  if (elo >= 1200) return { label: "Gold", color: "#eab308", bg: "bg-yellow-500/10 border-yellow-500/30" };
  if (elo >= 1000) return { label: "Silver", color: "#94a3b8", bg: "bg-slate-500/10 border-slate-500/30" };
  return { label: "Bronze", color: "#b45309", bg: "bg-amber-800/10 border-amber-800/30" };
}

export default function Elo() {
  const today = new Date().toISOString().split("T")[0];
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: eloData, isLoading } = useGetEloSummary();
  const { data: todayLog } = useGetDailyLog({ date: today });

  const [form, setForm] = useState({
    sleepHours: "",
    focusedHours: "",
    lecturesTaken: "",
    questionsDone: "",
    meditationDone: false,
    exerciseDone: false,
  });

  const submitLog = useSubmitDailyLog();

  const handleSubmit = () => {
    submitLog.mutate({
      data: {
        date: today,
        sleepHours: Number(form.sleepHours) || 0,
        focusedHours: Number(form.focusedHours) || 0,
        lecturesTaken: Number(form.lecturesTaken) || 0,
        questionsDone: Number(form.questionsDone) || 0,
        meditationDone: form.meditationDone,
        exerciseDone: form.exerciseDone,
      }
    }, {
      onSuccess: (data) => {
        qc.invalidateQueries({ queryKey: getGetEloSummaryQueryKey() });
        qc.invalidateQueries({ queryKey: getGetDailyLogQueryKey() });
        qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        const delta = data.delta;
        toast({
          title: delta >= 0 ? `+${delta} ELO gained! 🎯` : `${delta} ELO lost`,
          description: data.reason,
        });
      }
    });
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-48 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (!eloData) return null;

  const tier = EloTier(eloData.currentElo);
  const minProgress = Math.max(0, Math.min(100, ((eloData.currentElo - eloData.monthlyEloMinTarget) / (eloData.monthlyEloMaxTarget - eloData.monthlyEloMinTarget)) * 100));

  const chartData = eloData.history.slice().reverse().map(h => ({
    date: h.date,
    elo: h.eloValue,
    delta: h.delta,
  }));

  return (
    <div className="space-y-6">
      {/* ELO Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className={`bg-card border ${tier.bg} md:col-span-1`}>
          <CardContent className="pt-6 pb-4 text-center">
            <Swords className="h-10 w-10 mx-auto mb-2" style={{ color: tier.color }} />
            <div className="text-5xl font-black font-mono mb-1" style={{ color: tier.color }}>
              {eloData.currentElo}
            </div>
            <Badge className="text-xs font-bold" style={{ backgroundColor: tier.color + "33", color: tier.color, border: `1px solid ${tier.color}66` }}>
              {tier.label}
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-card md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              Monthly ELO Targets
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Min Target</span>
              <span className="font-mono text-red-400">{eloData.monthlyEloMinTarget}</span>
            </div>
            <Progress value={minProgress} className="h-3" />
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Max Target</span>
              <span className="font-mono text-green-400">{eloData.monthlyEloMaxTarget}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Current</span>
              <span className="font-mono font-bold" style={{ color: tier.color }}>{eloData.currentElo}</span>
            </div>
            <div className={`text-xs p-2 rounded border text-center font-medium ${
              eloData.currentElo >= eloData.monthlyEloMaxTarget ? "bg-green-500/10 border-green-500/30 text-green-400" :
              eloData.currentElo >= eloData.monthlyEloMinTarget ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-400" :
              "bg-red-500/10 border-red-500/30 text-red-400"
            }`}>
              {eloData.currentElo >= eloData.monthlyEloMaxTarget ? "🏆 Max target reached!" :
               eloData.currentElo >= eloData.monthlyEloMinTarget ? `✅ On track — ${eloData.monthlyEloMaxTarget - eloData.currentElo} to max` :
               `⚠️ Below minimum — ${eloData.currentElo - eloData.monthlyEloMinTarget} below target`}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Log Form */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FlameKindling className="h-4 w-4 text-orange-400" />
              Daily Log — {today}
              {todayLog && <Badge variant="outline" className="text-xs ml-auto">Already submitted</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <Moon className="h-3.5 w-3.5 text-blue-400" /> Sleep Hours
                </Label>
                <Input type="number" min={0} max={24} step={0.5} placeholder="7.5"
                  value={todayLog ? String(todayLog.sleepHours) : form.sleepHours}
                  onChange={e => setForm(f => ({ ...f, sleepHours: e.target.value }))}
                  disabled={!!todayLog} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <Brain className="h-3.5 w-3.5 text-purple-400" /> Focused Study (h)
                  <span className="text-muted-foreground ml-auto">min 6h</span>
                </Label>
                <Input type="number" min={0} max={24} step={0.5} placeholder="8"
                  value={todayLog ? String(todayLog.focusedHours) : form.focusedHours}
                  onChange={e => setForm(f => ({ ...f, focusedHours: e.target.value }))}
                  disabled={!!todayLog} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-green-400" /> Lectures Taken
                </Label>
                <Input type="number" min={0} placeholder="3"
                  value={todayLog ? String(todayLog.lecturesTaken) : form.lecturesTaken}
                  onChange={e => setForm(f => ({ ...f, lecturesTaken: e.target.value }))}
                  disabled={!!todayLog} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-yellow-400" /> Questions Done
                </Label>
                <Input type="number" min={0} placeholder="50"
                  value={todayLog ? String(todayLog.questionsDone) : form.questionsDone}
                  onChange={e => setForm(f => ({ ...f, questionsDone: e.target.value }))}
                  disabled={!!todayLog} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "meditationDone", label: "Meditation", icon: Brain, color: "text-purple-400" },
                { key: "exerciseDone", label: "Exercise", icon: Dumbbell, color: "text-green-400" },
              ].map(({ key, label, icon: Icon, color }) => {
                const val = todayLog ? todayLog[key as keyof typeof todayLog] as boolean : form[key as "meditationDone" | "exerciseDone"];
                return (
                  <button
                    key={key}
                    disabled={!!todayLog}
                    onClick={() => setForm(f => ({ ...f, [key]: !f[key as "meditationDone" | "exerciseDone"] }))}
                    className={`flex items-center gap-2 p-3 rounded-lg border transition-colors ${val
                      ? "bg-green-500/10 border-green-500/30 text-green-400"
                      : "bg-secondary/30 border-border text-muted-foreground hover:border-primary/30"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${val ? "text-green-400" : color}`} />
                    <span className="text-sm font-medium">{label}</span>
                    {val && <span className="ml-auto text-xs">✓</span>}
                  </button>
                );
              })}
            </div>

            {!todayLog && (
              <Button onClick={handleSubmit} disabled={submitLog.isPending} className="w-full">
                {submitLog.isPending ? "Submitting..." : "Submit Daily Log & Update ELO"}
              </Button>
            )}

            {todayLog && (
              <div className={`text-sm p-3 rounded-lg border text-center ${todayLog.eloDelta >= 0 ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-red-500/10 border-red-500/30 text-red-400"}`}>
                Today's ELO change: <strong>{todayLog.eloDelta >= 0 ? "+" : ""}{todayLog.eloDelta}</strong>
              </div>
            )}

            {/* ELO Rules */}
            <div className="text-xs text-muted-foreground space-y-1 bg-secondary/20 rounded-lg p-3 border border-border">
              <p className="font-semibold text-foreground mb-2">ELO Rules</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <span>Study ≥ 10h → <span className="text-green-400">+40</span></span>
                <span>Study &lt; 6h → <span className="text-red-400">-25</span></span>
                <span>Study 8-10h → <span className="text-green-400">+25</span></span>
                <span>No meditation → <span className="text-red-400">-15</span></span>
                <span>Study 6-8h → <span className="text-green-400">+15</span></span>
                <span>No exercise → <span className="text-red-400">-15</span></span>
                <span>Meditation ✓ → <span className="text-green-400">+10</span></span>
                <span>No questions → <span className="text-red-400">-20</span></span>
                <span>Exercise ✓ → <span className="text-green-400">+10</span></span>
                <span>2+ fails → <span className="text-red-400">-30 extra</span></span>
                <span>30+ questions → <span className="text-green-400">+20</span></span>
                <span>4 fails → <span className="text-red-400">-100 extra</span></span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ELO Chart */}
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              ELO History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
                Submit daily logs to see your ELO chart
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="eloGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={s => s.slice(5)} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 11 }}
                    formatter={(val, name) => [val, "ELO"]}
                    labelFormatter={s => `Date: ${s}`}
                  />
                  <ReferenceLine y={eloData.monthlyEloMinTarget} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "Min", position: "right", fontSize: 9, fill: "#ef4444" }} />
                  <ReferenceLine y={eloData.monthlyEloMaxTarget} stroke="#22c55e" strokeDasharray="3 3" label={{ value: "Max", position: "right", fontSize: 9, fill: "#22c55e" }} />
                  <Area type="monotone" dataKey="elo" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#eloGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {/* Recent history */}
            {eloData.history.length > 0 && (
              <div className="mt-4 space-y-1.5 max-h-[140px] overflow-y-auto">
                {eloData.history.slice(0, 10).map((h, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-mono w-20 shrink-0">{h.date}</span>
                    <span className="font-mono font-bold w-12 shrink-0">{h.eloValue}</span>
                    <span className={`font-mono shrink-0 ${h.delta >= 0 ? "text-green-400" : "text-red-400"}`}>
                      {h.delta >= 0 ? <TrendingUp className="h-3 w-3 inline mr-0.5" /> : <TrendingDown className="h-3 w-3 inline mr-0.5" />}
                      {h.delta >= 0 ? "+" : ""}{h.delta}
                    </span>
                    <span className="text-muted-foreground truncate">{h.reason?.split(",")[0]}</span>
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
