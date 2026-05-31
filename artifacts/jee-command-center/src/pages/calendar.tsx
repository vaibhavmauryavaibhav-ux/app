import { useState, useMemo } from "react";
import { useListCalendarTasks, useCreateCalendarTask, useUpdateCalendarTask, useDeleteCalendarTask, useListSubjects, getListCalendarTasksQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, Circle, Plus, Trash2, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const COLORS = [
  "#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#84cc16",
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function Calendar() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(today.toISOString().split("T")[0]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newColor, setNewColor] = useState("#6366f1");
  const [newSubjectId, setNewSubjectId] = useState<string>("none");

  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: tasks = [] } = useListCalendarTasks({ month: String(month + 1), year: String(year) });
  const { data: subjects = [] } = useListSubjects();
  const createTask = useCreateCalendarTask();
  const updateTask = useUpdateCalendarTask();
  const deleteTask = useDeleteCalendarTask();

  const tasksByDate = useMemo(() => {
    const map: Record<string, typeof tasks> = {};
    tasks.forEach(t => {
      if (!map[t.date]) map[t.date] = [];
      map[t.date].push(t);
    });
    return map;
  }, [tasks]);

  const selectedTasks = tasksByDate[selectedDate] ?? [];

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const handleCreate = () => {
    if (!newTitle.trim()) return;
    createTask.mutate({
      data: {
        title: newTitle.trim(),
        description: newDesc.trim(),
        date: selectedDate,
        subjectId: newSubjectId !== "none" ? Number(newSubjectId) : null,
        color: newColor,
      }
    }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListCalendarTasksQueryKey() });
        setShowAddDialog(false);
        setNewTitle(""); setNewDesc(""); setNewColor("#6366f1"); setNewSubjectId("none");
        toast({ title: "Task added!" });
      }
    });
  };

  const toggleTask = (id: number, completed: boolean) => {
    updateTask.mutate({ id, data: { completed: !completed } }, {
      onSuccess: () => qc.invalidateQueries({ queryKey: getListCalendarTasksQueryKey() })
    });
  };

  const handleDelete = (id: number) => {
    deleteTask.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListCalendarTasksQueryKey() });
        toast({ title: "Task removed" });
      }
    });
  };

  const todayStr = today.toISOString().split("T")[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar grid */}
        <Card className="lg:col-span-2 bg-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
              <CardTitle className="text-base font-mono">{MONTH_NAMES[month]} {year}</CardTitle>
              <Button variant="ghost" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Day headers */}
            <div className="grid grid-cols-7 mb-1">
              {DAY_NAMES.map(d => (
                <div key={d} className="text-center text-xs text-muted-foreground py-1 font-medium">{d}</div>
              ))}
            </div>
            {/* Day cells */}
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const dayTasks = tasksByDate[dateStr] ?? [];
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                const completedCount = dayTasks.filter(t => t.completed).length;

                return (
                  <button
                    key={day}
                    onClick={() => setSelectedDate(dateStr)}
                    className={cn(
                      "relative rounded-lg p-1 min-h-[52px] text-left transition-colors hover:bg-secondary/30",
                      isSelected && "bg-primary/10 border border-primary/30",
                      isToday && !isSelected && "bg-secondary/20",
                    )}
                  >
                    <span className={cn(
                      "text-xs font-mono flex h-5 w-5 items-center justify-center rounded-full",
                      isToday && "bg-primary text-primary-foreground font-bold",
                      !isToday && "text-foreground"
                    )}>{day}</span>
                    {dayTasks.length > 0 && (
                      <div className="mt-0.5 space-y-0.5">
                        {dayTasks.slice(0, 2).map((t, idx) => (
                          <div key={idx} className={cn(
                            "text-[9px] leading-tight rounded px-1 py-0.5 truncate",
                            t.completed ? "opacity-50 line-through" : ""
                          )} style={{ backgroundColor: t.color + "33", color: t.color }}>
                            {t.title}
                          </div>
                        ))}
                        {dayTasks.length > 2 && (
                          <div className="text-[9px] text-muted-foreground px-1">+{dayTasks.length - 2} more</div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Tasks for selected date */}
        <div className="space-y-4">
          <Card className="bg-card">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", month: "short", day: "numeric" })}
                </CardTitle>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowAddDialog(true)}>
                  <Plus className="h-3 w-3 mr-1" /> Task
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {selectedTasks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <CalendarDays className="h-7 w-7 mx-auto mb-2 opacity-30" />
                  <p>No tasks planned</p>
                  <Button size="sm" className="mt-2 text-xs" onClick={() => setShowAddDialog(true)}>
                    <Plus className="h-3 w-3 mr-1" /> Add Task
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedTasks.map(task => (
                    <div key={task.id} className={cn(
                      "flex items-start gap-2 p-2.5 rounded-lg border transition-colors",
                      task.completed ? "opacity-60 border-border/50" : "border-border hover:bg-secondary/20"
                    )} style={{ borderLeftWidth: 3, borderLeftColor: task.color }}>
                      <button onClick={() => toggleTask(task.id, task.completed)} className="mt-0.5 shrink-0">
                        {task.completed
                          ? <CheckCircle className="h-4 w-4 text-green-400" />
                          : <Circle className="h-4 w-4 text-muted-foreground hover:text-primary" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-sm font-medium", task.completed && "line-through text-muted-foreground")}>
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>
                        )}
                        {task.subjectId && subjects.find(s => s.id === task.subjectId) && (
                          <Badge variant="outline" className="mt-1 text-[10px] h-4 px-1" style={{ borderColor: subjects.find(s => s.id === task.subjectId)?.color }}>
                            {subjects.find(s => s.id === task.subjectId)?.name}
                          </Badge>
                        )}
                      </div>
                      <button onClick={() => handleDelete(task.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Monthly overview */}
          <Card className="bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs text-muted-foreground uppercase tracking-wider">This Month</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                { label: "Total Tasks", value: tasks.length },
                { label: "Completed", value: tasks.filter(t => t.completed).length },
                { label: "Pending", value: tasks.filter(t => !t.completed).length },
              ].map(s => (
                <div key={s.label} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{s.label}</span>
                  <span className="font-mono font-bold">{s.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Task Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Task — {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Task Title *</Label>
              <Input placeholder="e.g. Complete Electrostatics DPP" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea placeholder="Optional details..." value={newDesc} onChange={e => setNewDesc(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Subject (optional)</Label>
                <Select value={newSubjectId} onValueChange={setNewSubjectId}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {subjects.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-1.5 flex-wrap">
                  {COLORS.map(c => (
                    <button key={c} onClick={() => setNewColor(c)}
                      className={cn("h-6 w-6 rounded-full border-2 transition-transform", newColor === c ? "border-white scale-110" : "border-transparent hover:scale-105")}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newTitle.trim() || createTask.isPending}>
              {createTask.isPending ? "Adding..." : "Add Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
