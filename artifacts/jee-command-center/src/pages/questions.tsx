import { useListQuestionStats, useUpsertQuestionStat, useListSubjects, useListChapters, getListQuestionStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HelpCircle, BookOpen, FileText, TrendingUp, Zap } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState, useCallback } from "react";

function StatInput({ label, value, icon: Icon, color, onUpdate }: {
  label: string;
  value: number;
  icon: any;
  color: string;
  onUpdate: (v: number) => void;
}) {
  const [local, setLocal] = useState(String(value));

  const handleBlur = () => {
    const n = parseInt(local);
    if (!isNaN(n) && n >= 0 && n !== value) onUpdate(n);
    else setLocal(String(value));
  };

  return (
    <div className="space-y-1">
      <div className={`flex items-center gap-1.5 text-xs font-medium ${color}`}>
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <Input
        type="number"
        min={0}
        value={local}
        onChange={e => setLocal(e.target.value)}
        onBlur={handleBlur}
        className="h-8 text-center font-mono text-sm"
      />
    </div>
  );
}

export default function Questions() {
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const { data: subjects } = useListSubjects();
  const { data: chapters, isLoading: chaptersLoading } = useListChapters(
    filterSubject !== "all" ? { subjectId: Number(filterSubject) } : undefined
  );
  const { data: stats, isLoading: statsLoading } = useListQuestionStats(
    filterSubject !== "all" ? { subjectId: Number(filterSubject) } : undefined
  );
  const upsert = useUpsertQuestionStat();
  const qc = useQueryClient();
  const { toast } = useToast();

  const handleUpdate = useCallback((chapterId: number, field: string, value: number) => {
    upsert.mutate({ chapterId, data: { [field]: value } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListQuestionStatsQueryKey() });
      },
    });
  }, [upsert, qc]);

  if (statsLoading || chaptersLoading) return (
    <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
  );

  const statsMap = Object.fromEntries((stats ?? []).map((s: any) => [s.chapterId, s]));
  const chapList = chapters ?? [];

  const totalDpp = (stats ?? []).reduce((s: number, r: any) => s + r.dppSolved, 0);
  const totalModule = (stats ?? []).reduce((s: number, r: any) => s + r.moduleSolved, 0);
  const totalPyq = (stats ?? []).reduce((s: number, r: any) => s + r.pyqSolved, 0);
  const totalMock = (stats ?? []).reduce((s: number, r: any) => s + r.mockSolved, 0);

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "DPP Solved", value: totalDpp, icon: HelpCircle, color: "text-blue-400" },
          { label: "Module Solved", value: totalModule, icon: BookOpen, color: "text-green-400" },
          { label: "PYQ Solved", value: totalPyq, icon: FileText, color: "text-yellow-400" },
          { label: "Mock Solved", value: totalMock, icon: Zap, color: "text-purple-400" },
        ].map(s => (
          <Card key={s.label} className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className={`flex items-center gap-2 mb-1 ${s.color}`}>
                <s.icon className="h-4 w-4" />
                <span className="text-xs text-muted-foreground">{s.label}</span>
              </div>
              <div className="text-2xl font-bold font-mono">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All subjects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {(subjects ?? []).map(s => (
              <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Chapter table */}
      {chapList.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <HelpCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No chapters found. Import lectures first.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {chapList.map((ch: any) => {
            const stat = statsMap[ch.id] ?? { dppSolved: 0, moduleSolved: 0, pyqSolved: 0, mockSolved: 0, completionPercent: 0 };
            const total = stat.dppSolved + stat.moduleSolved + stat.pyqSolved + stat.mockSolved;
            const pct = Math.min(100, (total / 100) * 100);

            return (
              <Card key={ch.id} className="bg-card">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-sm font-semibold truncate">{ch.name}</h3>
                        <span className="text-xs text-muted-foreground font-mono shrink-0">{total} total</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={pct} className="h-1.5 flex-1" />
                        <span className="text-xs font-mono text-muted-foreground shrink-0">{Math.round(pct)}%</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3 shrink-0">
                      <StatInput label="DPP" value={stat.dppSolved} icon={HelpCircle} color="text-blue-400"
                        onUpdate={v => handleUpdate(ch.id, "dppSolved", v)} />
                      <StatInput label="Module" value={stat.moduleSolved} icon={BookOpen} color="text-green-400"
                        onUpdate={v => handleUpdate(ch.id, "moduleSolved", v)} />
                      <StatInput label="PYQ" value={stat.pyqSolved} icon={FileText} color="text-yellow-400"
                        onUpdate={v => handleUpdate(ch.id, "pyqSolved", v)} />
                      <StatInput label="Mock" value={stat.mockSolved} icon={Zap} color="text-purple-400"
                        onUpdate={v => handleUpdate(ch.id, "mockSolved", v)} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
