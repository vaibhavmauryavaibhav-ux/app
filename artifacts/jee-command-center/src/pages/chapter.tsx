import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetChapter, useListLectures, useCompleteLecture, useUpdateLecture, getGetChapterQueryKey, getListLecturesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Circle, Clock, BookOpen, PenLine, Search, ChevronLeft, Tag, HelpCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function TaskToggle({ done, onClick, icon: Icon, label }: {
  done: boolean; onClick: () => void; icon: any; label: string;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${
        done ? "bg-green-500/20 text-green-400 border-green-500/30" : "bg-secondary/50 text-muted-foreground border-border hover:text-foreground"
      }`}
    >
      <Icon className="h-3 w-3" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function QuestionsDoneInput({ lectureId, current, onUpdate }: { lectureId: number; current: number; onUpdate: () => void }) {
  const [val, setVal] = useState(String(current));
  const [editing, setEditing] = useState(false);
  const updateLec = useUpdateLecture();

  const handleSave = () => {
    const num = parseInt(val) || 0;
    updateLec.mutate({ id: lectureId, data: { questionsDone: num } as any }, {
      onSuccess: () => { onUpdate(); setEditing(false); }
    });
  };

  if (!editing) {
    return (
      <button
        onClick={() => { setVal(String(current)); setEditing(true); }}
        className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${
          current > 0 ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" : "bg-secondary/50 text-muted-foreground border-border hover:text-foreground"
        }`}
      >
        <HelpCircle className="h-3 w-3" />
        <span>{current > 0 ? `${current}Q` : "Qs"}</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Input
        type="number"
        min={0}
        value={val}
        onChange={e => setVal(e.target.value)}
        className="h-6 w-16 text-xs font-mono px-1.5"
        autoFocus
        onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
      />
      <button onClick={handleSave} className="text-xs px-1.5 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30 transition-colors">
        ✓
      </button>
      <button onClick={() => setEditing(false)} className="text-xs px-1.5 py-0.5 rounded bg-secondary/50 text-muted-foreground border border-border hover:text-foreground transition-colors">
        ✕
      </button>
    </div>
  );
}

export default function ChapterDetail() {
  const params = useParams<{ chapterId: string }>();
  const [, navigate] = useLocation();
  const chapterId = Number(params.chapterId);

  const { data: chapter, isLoading: chapLoading } = useGetChapter(chapterId);
  const { data: lectures, isLoading: lecsLoading } = useListLectures({ chapterId });
  const completeLec = useCompleteLecture();
  const updateLec = useUpdateLecture();
  const qc = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getGetChapterQueryKey(chapterId) });
    qc.invalidateQueries({ queryKey: getListLecturesQueryKey({ chapterId }) });
  };

  const handleCompleteLec = (id: number) => {
    completeLec.mutate({ id }, {
      onSuccess: () => { invalidate(); toast({ title: "Lecture complete! 6 revisions scheduled." }); },
    });
  };

  const toggleTask = (id: number, field: "homeworkCompleted" | "notesCompleted" | "pyqPracticed" | "modulePracticed", current: boolean) => {
    updateLec.mutate({ id, data: { [field]: !current } }, {
      onSuccess: () => { invalidate(); },
    });
  };

  if (chapLoading || lecsLoading) return (
    <div className="space-y-4">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );

  if (!chapter) return <div className="text-muted-foreground text-center py-20">Chapter not found</div>;

  const lecs = lectures ?? [];
  const totalQsDone = lecs.reduce((sum, l) => sum + ((l as any).questionsDone ?? 0), 0);

  return (
    <div className="space-y-6">
      <button onClick={() => navigate(-1 as any)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="h-4 w-4" />
        Back
      </button>

      <Card className="bg-card">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-6 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <h2 className="text-lg font-bold">{chapter.name}</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {chapter.completedLectures}/{chapter.totalLectures} lectures · {Math.round(chapter.completedMinutes / 60 * 10) / 10}h / {Math.round(chapter.totalMinutes / 60 * 10) / 10}h
              </p>
              {totalQsDone > 0 && (
                <p className="text-xs text-yellow-400 mt-0.5 font-mono">{totalQsDone} questions done across all lectures</p>
              )}
              <div className="flex gap-4 mt-3">
                <Progress value={(chapter.completedLectures / Math.max(chapter.totalLectures, 1)) * 100} className="h-1.5 flex-1" />
                <span className="text-xs font-mono text-muted-foreground shrink-0">
                  {Math.round(chapter.masteryScore)}% mastery
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center shrink-0">
              {[
                { label: "Homework", val: Math.round(chapter.homeworkProgress ?? 0) },
                { label: "Notes", val: Math.round(chapter.notesProgress ?? 0) },
                { label: "PYQ", val: Math.round(chapter.pyqProgress ?? 0) },
                { label: "Revision", val: Math.round(chapter.revisionProgress ?? 0) },
              ].map(s => (
                <div key={s.label} className="bg-secondary/50 rounded p-2 min-w-[70px]">
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                  <div className="text-sm font-mono font-bold">{s.val}%</div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            Lectures
            <span className="font-mono text-muted-foreground">({lecs.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {lecs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No lectures in this chapter</p>
            </div>
          ) : (
            <div className="space-y-2">
              {lecs.map((l: any) => (
                <div key={l.id}
                  className={`rounded-lg border transition-colors ${l.lectureCompleted ? "border-green-500/20 bg-green-500/5" : "border-border"}`}
                >
                  <div className="flex items-start gap-3 p-3">
                    <button
                      onClick={() => !l.lectureCompleted && handleCompleteLec(l.id)}
                      className={`mt-0.5 shrink-0 transition-colors ${l.lectureCompleted ? "text-green-400" : "text-muted-foreground hover:text-primary"}`}
                    >
                      {l.lectureCompleted ? <CheckCircle className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-muted-foreground shrink-0">L{l.lectureNumber}</span>
                        <p className={`text-sm font-medium truncate ${l.lectureCompleted ? "text-muted-foreground" : ""}`}>
                          {l.title}
                        </p>
                        {l.isExtraLecture && <Badge variant="secondary" className="text-xs shrink-0">Extra</Badge>}
                        {l.isRecorded && <Badge variant="outline" className="text-xs shrink-0">Recorded</Badge>}
                        {!l.dppAvailable && <Badge variant="destructive" className="text-xs shrink-0">No DPP</Badge>}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {l.durationMinutes > 0 ? `${Math.floor(l.durationMinutes / 60)}h ${l.durationMinutes % 60}m` : "—"}
                        </span>

                        {/* Questions done — always visible */}
                        <QuestionsDoneInput
                          lectureId={l.id}
                          current={l.questionsDone ?? 0}
                          onUpdate={invalidate}
                        />

                        {l.lectureCompleted && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <TaskToggle done={l.homeworkCompleted}
                              onClick={() => toggleTask(l.id, "homeworkCompleted", l.homeworkCompleted)}
                              icon={PenLine} label="HW" />
                            <TaskToggle done={l.notesCompleted}
                              onClick={() => toggleTask(l.id, "notesCompleted", l.notesCompleted)}
                              icon={BookOpen} label="Notes" />
                            <TaskToggle done={l.pyqPracticed}
                              onClick={() => toggleTask(l.id, "pyqPracticed", l.pyqPracticed)}
                              icon={Search} label="PYQ" />
                            <TaskToggle done={l.modulePracticed}
                              onClick={() => toggleTask(l.id, "modulePracticed", l.modulePracticed)}
                              icon={Tag} label="Module" />
                            <span className="text-xs text-muted-foreground font-mono">
                              {l.revisionCount ?? 0} revisions
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
