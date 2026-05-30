import { useGetBacklog, useListLectures, useCompleteLecture, useUpdateLecture, getGetBacklogQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Circle, BookOpen, PenLine, Search, FileText, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

type TaskType = "lectures" | "homework" | "notes" | "pyq";

export default function Backlog() {
  const [activeTab, setActiveTab] = useState<TaskType>("lectures");
  const { data: backlog, isLoading: backlogLoading } = useGetBacklog();
  const { data: lectures, isLoading: lecturesLoading } = useListLectures();
  const completeLec = useCompleteLecture();
  const updateLec = useUpdateLecture();
  const qc = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getGetBacklogQueryKey() });
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const handleCompleteLec = (id: number) => {
    completeLec.mutate({ id }, {
      onSuccess: () => { invalidate(); toast({ title: "Lecture completed! Revisions scheduled." }); },
    });
  };

  const handleUpdateTask = (id: number, field: "homeworkCompleted" | "notesCompleted" | "pyqPracticed") => {
    updateLec.mutate({ id, data: { [field]: true } }, {
      onSuccess: () => { invalidate(); toast({ title: "Task marked done!" }); },
    });
  };

  if (backlogLoading || lecturesLoading) {
    return <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full" />)}</div>;
  }

  const b = backlog;
  const lecs = lectures ?? [];

  const pendingLectures = lecs.filter((l: any) => !l.lectureCompleted);
  const pendingHomework = lecs.filter((l: any) => l.lectureCompleted && !l.homeworkCompleted);
  const pendingNotes = lecs.filter((l: any) => l.lectureCompleted && !l.notesCompleted);
  const pendingPyqs = lecs.filter((l: any) => l.lectureCompleted && !l.pyqPracticed);

  const tabs: Array<{ key: TaskType; label: string; icon: any; count: number; color: string }> = [
    { key: "lectures", label: "Lectures", icon: BookOpen, count: pendingLectures.length, color: "text-blue-400" },
    { key: "homework", label: "Homework", icon: PenLine, count: pendingHomework.length, color: "text-purple-400" },
    { key: "notes", label: "Notes", icon: FileText, count: pendingNotes.length, color: "text-green-400" },
    { key: "pyq", label: "PYQ", icon: Search, count: pendingPyqs.length, color: "text-orange-400" },
  ];

  const activeItems =
    activeTab === "lectures" ? pendingLectures
    : activeTab === "homework" ? pendingHomework
    : activeTab === "notes" ? pendingNotes
    : pendingPyqs;

  const handleAction = (id: number) => {
    if (activeTab === "lectures") handleCompleteLec(id);
    else if (activeTab === "homework") handleUpdateTask(id, "homeworkCompleted");
    else if (activeTab === "notes") handleUpdateTask(id, "notesCompleted");
    else handleUpdateTask(id, "pyqPracticed");
  };

  return (
    <div className="space-y-6">
      {/* Overview stats */}
      {b && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="h-4 w-4 text-red-400" />
                <span className="text-xs text-muted-foreground">Total Backlog</span>
              </div>
              <div className="text-2xl font-bold font-mono text-red-400">{b.totalBacklog}</div>
              <Progress value={100 - b.backlogPercent} className="h-1 mt-2" />
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className="text-xs text-muted-foreground mb-1">Clear In</div>
              <div className="text-2xl font-bold font-mono">{b.estimatedDaysToClear}d</div>
              <div className="text-xs text-muted-foreground mt-1">at 10 tasks/day</div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className="text-xs text-muted-foreground mb-1">Backlog %</div>
              <div className="text-2xl font-bold font-mono">{b.backlogPercent.toFixed(1)}%</div>
              <div className="text-xs text-muted-foreground mt-1">of all tasks</div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className="text-xs text-muted-foreground mb-1">Overdue Revisions</div>
              <div className="text-2xl font-bold font-mono text-yellow-400">{b.pendingRevisionsCount}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* By subject */}
      {b?.backlogBySubject && b.backlogBySubject.length > 0 && (
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Backlog by Subject</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {b.backlogBySubject.map((s: any) => (
              <div key={s.subjectId} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{s.name}</span>
                  <span className="font-mono text-muted-foreground">{s.backlogCount} tasks</span>
                </div>
                <Progress value={100 - s.backlogPercent} className="h-1.5" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Task list */}
      <div className="flex flex-wrap gap-2 mb-2">
        {tabs.map(t => (
          <Button key={t.key} variant={activeTab === t.key ? "default" : "outline"} size="sm"
            onClick={() => setActiveTab(t.key)} className="gap-2 font-mono text-xs">
            <t.icon className={`h-3.5 w-3.5 ${t.color}`} />
            {t.label}
            <Badge variant="secondary" className="ml-1 font-mono">{t.count}</Badge>
          </Button>
        ))}
      </div>

      <Card className="bg-card">
        <CardContent className="pt-4">
          {activeItems.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-30 text-green-400" />
              <p className="text-sm">All cleared!</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {activeItems.map((l: any) => (
                <div key={l.id} className="flex items-center gap-3 py-3 hover:bg-secondary/30 rounded-lg px-2 transition-colors">
                  <button onClick={() => handleAction(l.id)} className="text-muted-foreground hover:text-primary transition-colors shrink-0">
                    <Circle className="h-4 w-4" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{l.title}</p>
                    <p className="text-xs text-muted-foreground">{Math.round(l.durationMinutes / 60 * 10) / 10}h</p>
                  </div>
                  <Button size="sm" variant="ghost" className="text-xs shrink-0" onClick={() => handleAction(l.id)}>
                    Mark done
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
