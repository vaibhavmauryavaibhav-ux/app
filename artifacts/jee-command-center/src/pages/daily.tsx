import { useGetDailyCommandCenter, useUpdateRevision, useCompleteLecture, useUpdateLecture, getGetDailyCommandCenterQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Circle, Repeat, BookOpen, PenLine, Search, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    overdue: "bg-red-500/20 text-red-400 border-red-500/30",
    due_today: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    upcoming: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    completed: "bg-green-500/20 text-green-400 border-green-500/30",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded border font-mono ${variants[status] ?? variants.upcoming}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function RevisionItem({ revision, onComplete }: {
  revision: { id: number; revisionNumber: number; status: string; lectureTitle?: string | null; completed: boolean };
  onComplete: (id: number) => void;
}) {
  const revLabel = ["R1", "R2", "R3", "R4", "R5", "R6"][revision.revisionNumber - 1] ?? `R${revision.revisionNumber}`;
  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-secondary/50 transition-colors">
      <button
        onClick={() => !revision.completed && onComplete(revision.id)}
        className="text-muted-foreground hover:text-primary transition-colors shrink-0"
      >
        {revision.completed ? <CheckCircle className="h-4 w-4 text-green-400" /> : <Circle className="h-4 w-4" />}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm truncate ${revision.completed ? "line-through text-muted-foreground" : ""}`}>
          {revision.lectureTitle ?? "Unknown lecture"}
        </p>
      </div>
      <Badge variant="outline" className="font-mono text-xs shrink-0">{revLabel}</Badge>
      <StatusBadge status={revision.status} />
    </div>
  );
}

function LectureItem({ lecture, label, onDone }: {
  lecture: { id: number; title: string; durationMinutes: number; lectureCompleted?: boolean };
  label: string;
  onDone: (id: number) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-secondary/50 transition-colors">
      <button onClick={() => onDone(lecture.id)} className="text-muted-foreground hover:text-primary transition-colors shrink-0">
        <Circle className="h-4 w-4" />
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-sm truncate">{lecture.title}</p>
        <p className="text-xs text-muted-foreground">{Math.round(lecture.durationMinutes / 60 * 10) / 10}h</p>
      </div>
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
    </div>
  );
}

export default function Daily() {
  const { data, isLoading } = useGetDailyCommandCenter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const completeRevMutation = useUpdateRevision();
  const completeLecMutation = useCompleteLecture();
  const updateLecMutation = useUpdateLecture();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getGetDailyCommandCenterQueryKey() });
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const handleCompleteRev = (id: number) => {
    completeRevMutation.mutate({ id, data: { completed: true } }, {
      onSuccess: () => { invalidate(); toast({ title: "Revision marked complete!" }); },
    });
  };

  const handleCompleteLec = (id: number) => {
    completeLecMutation.mutate({ id }, {
      onSuccess: () => { invalidate(); toast({ title: "Lecture complete! Revisions scheduled." }); },
    });
  };

  const handleCompleteTask = (id: number, field: "homeworkCompleted" | "notesCompleted" | "pyqPracticed") => {
    updateLecMutation.mutate({ id, data: { [field]: true } }, {
      onSuccess: () => { invalidate(); toast({ title: "Task marked complete!" }); },
    });
  };

  if (isLoading) return (
    <div className="space-y-4">
      {[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full" />)}
    </div>
  );

  if (!data) return null;

  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  const allDone = data.dueRevisions.length === 0 && data.overdueRevisions.length === 0 &&
    data.pendingLectures.length === 0 && data.pendingHomework.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground font-mono">{today}</p>
          {allDone ? (
            <p className="text-green-400 font-medium mt-1">All caught up! Great work.</p>
          ) : (
            <p className="text-sm text-muted-foreground mt-1">
              {data.overdueItems} items need attention
            </p>
          )}
        </div>
        {data.overdueRevisions.length > 0 && (
          <div className="flex items-center gap-2 text-red-400 text-sm">
            <AlertTriangle className="h-4 w-4" />
            {data.overdueRevisions.length} overdue
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Due Revisions */}
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Repeat className="h-4 w-4 text-yellow-400" />
              Due Today
              {data.dueRevisions.length > 0 && (
                <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 ml-auto font-mono">
                  {data.dueRevisions.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.dueRevisions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No revisions due today</p>
            ) : (
              <div className="divide-y divide-border">
                {data.dueRevisions.map((r: any) => (
                  <RevisionItem key={r.id} revision={r} onComplete={handleCompleteRev} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Overdue */}
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              Overdue Revisions
              {data.overdueRevisions.length > 0 && (
                <Badge className="bg-red-500/20 text-red-400 border-red-500/30 ml-auto font-mono">
                  {data.overdueRevisions.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.overdueRevisions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No overdue revisions</p>
            ) : (
              <div className="divide-y divide-border max-h-64 overflow-y-auto">
                {data.overdueRevisions.map((r: any) => (
                  <RevisionItem key={r.id} revision={r} onComplete={handleCompleteRev} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Lectures */}
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-400" />
              Pending Lectures
              {data.pendingLectures.length > 0 && (
                <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 ml-auto font-mono">
                  {data.pendingLectures.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.pendingLectures.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No pending lectures</p>
            ) : (
              <div className="divide-y divide-border">
                {data.pendingLectures.slice(0, 8).map((l: any) => (
                  <LectureItem key={l.id} lecture={l} label="Watch" onDone={handleCompleteLec} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Tasks (Homework, Notes, PYQ) */}
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <PenLine className="h-4 w-4 text-purple-400" />
              Pending Tasks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.pendingHomework.length === 0 && data.pendingNotes.length === 0 && data.pendingPyqs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">All tasks done!</p>
            ) : (
              <>
                {data.pendingHomework.slice(0, 3).map((l: any) => (
                  <LectureItem key={`hw-${l.id}`} lecture={l} label="Homework" onDone={id => handleCompleteTask(id, "homeworkCompleted")} />
                ))}
                {data.pendingNotes.slice(0, 3).map((l: any) => (
                  <LectureItem key={`nt-${l.id}`} lecture={l} label="Notes" onDone={id => handleCompleteTask(id, "notesCompleted")} />
                ))}
                {data.pendingPyqs.slice(0, 3).map((l: any) => (
                  <LectureItem key={`pq-${l.id}`} lecture={l} label="PYQ" onDone={id => handleCompleteTask(id, "pyqPracticed")} />
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
