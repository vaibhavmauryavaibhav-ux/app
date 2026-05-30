import { useState } from "react";
import { useListRevisions, useUpdateRevision, getListRevisionsQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Circle, Repeat, Filter } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const REVISION_LABELS = ["R1", "R2", "R3", "R4", "R5", "R6"];
const INTERVALS = ["1 day", "3 days", "7 days", "21 days", "60 days", "120 days"];

const STATUS_STYLES: Record<string, string> = {
  overdue: "bg-red-500/20 text-red-400 border-red-500/30",
  due_today: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  upcoming: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  completed: "bg-green-500/20 text-green-400 border-green-500/30",
};

type FilterType = "all" | "overdue" | "due_today" | "upcoming" | "completed";

export default function Revisions() {
  const [filter, setFilter] = useState<FilterType>("all");
  const { data: revisions, isLoading } = useListRevisions();
  const updateRev = useUpdateRevision();
  const qc = useQueryClient();
  const { toast } = useToast();

  const handleComplete = (id: number, current: boolean) => {
    updateRev.mutate({ id, data: { completed: !current } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListRevisionsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        toast({ title: !current ? "Revision complete!" : "Revision unmarked" });
      },
    });
  };

  if (isLoading) return <div className="space-y-3">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>;

  const all = revisions ?? [];
  const filtered = filter === "all" ? all : all.filter((r: any) => r.status === filter);

  const counts = {
    overdue: all.filter((r: any) => r.status === "overdue").length,
    due_today: all.filter((r: any) => r.status === "due_today").length,
    upcoming: all.filter((r: any) => r.status === "upcoming").length,
    completed: all.filter((r: any) => r.status === "completed").length,
  };

  const filters: Array<{ key: FilterType; label: string; count?: number }> = [
    { key: "all", label: "All", count: all.length },
    { key: "overdue", label: "Overdue", count: counts.overdue },
    { key: "due_today", label: "Due Today", count: counts.due_today },
    { key: "upcoming", label: "Upcoming", count: counts.upcoming },
    { key: "completed", label: "Done", count: counts.completed },
  ];

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Overdue", count: counts.overdue, color: "text-red-400" },
          { label: "Due Today", count: counts.due_today, color: "text-yellow-400" },
          { label: "Upcoming", count: counts.upcoming, color: "text-blue-400" },
          { label: "Completed", count: counts.completed, color: "text-green-400" },
        ].map(s => (
          <Card key={s.label} className="bg-card">
            <CardContent className="pt-4 pb-4">
              <div className={`text-2xl font-bold font-mono ${s.color}`}>{s.count}</div>
              <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {filters.map(f => (
          <Button
            key={f.key}
            variant={filter === f.key ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f.key)}
            className="font-mono text-xs gap-2"
          >
            {f.label}
            <span className={`text-xs ${filter === f.key ? "" : "text-muted-foreground"}`}>
              {f.count}
            </span>
          </Button>
        ))}
      </div>

      {/* Revision list */}
      <Card className="bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Repeat className="h-4 w-4 text-primary" />
            {filter === "all" ? "All Revisions" : filters.find(f => f.key === filter)?.label}
            <span className="font-mono text-muted-foreground ml-1">({filtered.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Repeat className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No revisions in this category</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((r: any) => {
                const label = REVISION_LABELS[r.revisionNumber - 1] ?? `R${r.revisionNumber}`;
                const interval = INTERVALS[r.revisionNumber - 1] ?? "";
                return (
                  <div key={r.id} className="flex items-center gap-3 py-3 px-2 hover:bg-secondary/30 transition-colors rounded-lg">
                    <button
                      onClick={() => handleComplete(r.id, r.completed)}
                      className="text-muted-foreground hover:text-primary transition-colors shrink-0"
                    >
                      {r.completed
                        ? <CheckCircle className="h-5 w-5 text-green-400" />
                        : <Circle className="h-5 w-5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium truncate ${r.completed ? "line-through text-muted-foreground" : ""}`}>
                        {r.lectureTitle ?? "Lecture"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Due: {new Date(r.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground hidden sm:block">{interval}</span>
                      <Badge variant="outline" className="font-mono text-xs">{label}</Badge>
                      <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLES[r.status] ?? STATUS_STYLES.upcoming}`}>
                        {r.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
