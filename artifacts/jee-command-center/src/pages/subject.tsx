import { useParams, useLocation } from "wouter";
import { useGetSubjectDashboard, useListSubjects, getGetSubjectDashboardQueryKey, getListChaptersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Clock, Repeat, TrendingUp, ChevronRight, AlertTriangle, Star } from "lucide-react";
import { useMemo } from "react";

function HeatmapCell({ count, date }: { count: number; date: string }) {
  const intensity = count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
  const colors = ["bg-secondary/30", "bg-primary/20", "bg-primary/40", "bg-primary/60", "bg-primary/90"];
  return (
    <div
      className={`w-3 h-3 rounded-sm ${colors[intensity]} transition-colors`}
      title={`${date}: ${count} activities`}
    />
  );
}

function SubjectHeatmap({ subjectId }: { subjectId: number }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const gridStart = new Date(today);
  gridStart.setDate(gridStart.getDate() - 83);
  const cells: Array<{ date: string; count: number }> = [];
  for (let i = 0; i < 84; i++) {
    const d = new Date(gridStart);
    d.setDate(d.getDate() + i);
    cells.push({ date: d.toISOString().split("T")[0], count: 0 });
  }

  const weeks: Array<typeof cells> = [];
  for (let w = 0; w < 12; w++) weeks.push(cells.slice(w * 7, w * 7 + 7));

  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      <div className="flex flex-col gap-1 mr-1 shrink-0">
        {["M","T","W","T","F","S","S"].map((d, i) => (
          <div key={i} className="h-3 text-[9px] text-muted-foreground leading-none flex items-center">{d}</div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} className="flex flex-col gap-1 shrink-0">
          {week.map((cell, di) => (
            <HeatmapCell key={di} count={cell.count} date={cell.date} />
          ))}
        </div>
      ))}
    </div>
  );
}

function ChapterCard({ chapter, onClick }: { chapter: any; onClick: () => void }) {
  const masteryColor = chapter.masteryScore >= 70 ? "text-green-400"
    : chapter.masteryScore >= 40 ? "text-yellow-400"
    : "text-red-400";

  return (
    <div
      onClick={onClick}
      className="flex items-center gap-4 p-4 rounded-lg border border-border hover:bg-secondary/30 cursor-pointer transition-colors group"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <h3 className="text-sm font-semibold truncate">{chapter.name}</h3>
          <Badge variant="outline" className={`font-mono text-xs shrink-0 ${masteryColor}`}>
            {chapter.masteryScore.toFixed(0)}%
          </Badge>
        </div>
        <Progress value={(chapter.completedLectures / Math.max(chapter.totalLectures, 1)) * 100} className="h-1.5" />
        <div className="flex gap-3 mt-1.5 text-xs text-muted-foreground">
          <span>{chapter.completedLectures}/{chapter.totalLectures} lectures</span>
          <span>{Math.round(chapter.completedMinutes / 60 * 10) / 10}h studied</span>
          {chapter.completedLectures > 0 && (
            <>
              <span>HW: {Math.round(chapter.homeworkProgress)}%</span>
              <span>Notes: {Math.round(chapter.notesProgress)}%</span>
            </>
          )}
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
    </div>
  );
}

export default function SubjectDashboard() {
  const params = useParams<{ subjectId: string }>();
  const [, navigate] = useLocation();
  const subjectId = Number(params.subjectId);

  const { data, isLoading } = useGetSubjectDashboard(subjectId);

  if (isLoading) return (
    <div className="space-y-4">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );

  if (!data) return <div className="text-muted-foreground text-center py-20">Subject not found</div>;

  const { subject, chapters } = data;

  return (
    <div className="space-y-6">
      <Card className="bg-card" style={{ borderLeft: `4px solid ${subject.color}` }}>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-6 flex-wrap">
            <div>
              <h2 className="text-xl font-bold" style={{ color: subject.color }}>{subject.name}</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {chapters.length} chapters · {data.hoursStudied}h studied
              </p>
            </div>
            <div className="flex-1 min-w-[200px]">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Overall completion</span>
                <span className="font-mono">{data.completionPercent.toFixed(1)}%</span>
              </div>
              <Progress value={data.completionPercent} className="h-2" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Hours Studied", value: `${data.hoursStudied}h`, icon: Clock, color: "text-blue-400" },
          { label: "Remaining", value: `${data.hoursRemaining}h`, icon: BookOpen, color: "text-orange-400" },
          { label: "Revisions Due", value: data.revisionCount, icon: Repeat, color: "text-yellow-400" },
          { label: "Backlog", value: data.backlogCount, icon: AlertTriangle, color: "text-red-400" },
        ].map(s => (
          <Card key={s.label} className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className={`flex items-center gap-2 mb-1 ${s.color}`}>
                <s.icon className="h-3.5 w-3.5" />
                <span className="text-xs text-muted-foreground">{s.label}</span>
              </div>
              <div className="text-xl font-bold font-mono">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Activity Heatmap */}
      <Card className="bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Activity Heatmap (Last 12 Weeks)</CardTitle>
        </CardHeader>
        <CardContent>
          <SubjectHeatmap subjectId={subjectId} />
          <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
            <span>Less</span>
            {[0,1,2,4,7].map((n,i) => <HeatmapCell key={i} count={n} date="" />)}
            <span>More</span>
          </div>
        </CardContent>
      </Card>

      {((data.weakChapters ?? []).length > 0 || (data.strongChapters ?? []).length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(data.weakChapters ?? []).length > 0 && (
            <Card className="bg-card border-red-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  Needs Attention
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {(data.weakChapters ?? []).map((c: any) => (
                    <div key={c.id} onClick={() => navigate(`/chapter/${c.id}`)}
                      className="flex items-center justify-between text-sm cursor-pointer hover:text-primary transition-colors p-1 rounded">
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono text-red-400 shrink-0 ml-2">{c.masteryScore.toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          {(data.strongChapters ?? []).length > 0 && (
            <Card className="bg-card border-green-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-green-400">
                  <Star className="h-4 w-4" />
                  Strong Chapters
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {(data.strongChapters ?? []).map((c: any) => (
                    <div key={c.id} onClick={() => navigate(`/chapter/${c.id}`)}
                      className="flex items-center justify-between text-sm cursor-pointer hover:text-primary transition-colors p-1 rounded">
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono text-green-400 shrink-0 ml-2">{c.masteryScore.toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card className="bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            All Chapters
          </CardTitle>
        </CardHeader>
        <CardContent>
          {chapters.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No chapters yet. Import lectures to get started.</p>
              <Button className="mt-3" size="sm" onClick={() => navigate("/import")}>Import Lectures</Button>
            </div>
          ) : (
            <div className="space-y-2">
              {chapters.map((ch: any) => (
                <ChapterCard key={ch.id} chapter={ch} onClick={() => navigate(`/chapter/${ch.id}`)} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
