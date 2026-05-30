import { useState } from "react";
import { useListFormulas, useCreateFormula, useDeleteFormula, useListSubjects, useListChapters, getListFormulasQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Plus, Trash2, Search, Tag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Formulas() {
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subjectId: "", chapterId: "", title: "", content: "", tags: "" });

  const { data: formulas, isLoading } = useListFormulas({ search: search || undefined });
  const { data: subjects } = useListSubjects();
  const { data: chapters } = useListChapters(form.subjectId ? { subjectId: Number(form.subjectId) } : undefined);
  const createFormula = useCreateFormula();
  const deleteFormula = useDeleteFormula();
  const qc = useQueryClient();
  const { toast } = useToast();

  const handleCreate = () => {
    if (!form.title || !form.content || !form.subjectId) {
      toast({ title: "Fill required fields", description: "Subject, title, and content are required.", variant: "destructive" });
      return;
    }
    createFormula.mutate({
      data: {
        subjectId: Number(form.subjectId),
        chapterId: form.chapterId ? Number(form.chapterId) : (undefined as unknown as number),
        title: form.title,
        content: form.content,
        tags: form.tags || undefined,
      }
    }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListFormulasQueryKey() });
        setOpen(false);
        setForm({ subjectId: "", chapterId: "", title: "", content: "", tags: "" });
        toast({ title: "Formula added!" });
      },
    });
  };

  const handleDelete = (id: number) => {
    deleteFormula.mutate({ id }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListFormulasQueryKey() }); toast({ title: "Formula deleted" }); }
    });
  };

  const subjectMap = Object.fromEntries((subjects ?? []).map(s => [s.id, s]));
  const filteredFormulas = (formulas ?? []).filter((f: any) =>
    filterSubject === "all" || f.subjectId === Number(filterSubject)
  );

  if (isLoading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search formulas..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All subjects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {(subjects ?? []).map(s => (
              <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 shrink-0">
              <Plus className="h-4 w-4" />
              Add Formula
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Formula</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Subject *</Label>
                  <Select value={form.subjectId} onValueChange={v => setForm(f => ({ ...f, subjectId: v, chapterId: "" }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {(subjects ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Chapter</Label>
                  <Select value={form.chapterId} onValueChange={v => setForm(f => ({ ...f, chapterId: v }))} disabled={!form.subjectId}>
                    <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                    <SelectContent>
                      {(chapters ?? []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Title *</Label>
                <Input placeholder="e.g. Newton's Second Law" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Content / Formula *</Label>
                <Textarea
                  placeholder="F = ma&#10;v = u + at&#10;..."
                  className="font-mono text-sm min-h-[100px]"
                  value={form.content}
                  onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Tags (comma-separated)</Label>
                <Input placeholder="kinematics, mechanics" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              </div>
              <Button onClick={handleCreate} className="w-full" disabled={createFormula.isPending}>
                {createFormula.isPending ? "Adding..." : "Add Formula"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Formula grid */}
      {filteredFormulas.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No formulas yet</p>
          <p className="text-sm mt-1">Add formulas to build your reference sheet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredFormulas.map((f: any) => {
            const subject = subjectMap[f.subjectId];
            return (
              <Card key={f.id} className="bg-card group">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-sm font-semibold leading-snug">{f.title}</CardTitle>
                      {subject && (
                        <span className="text-xs font-medium" style={{ color: subject.color }}>{subject.name}</span>
                      )}
                    </div>
                    <button
                      onClick={() => handleDelete(f.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <pre className="text-xs font-mono bg-background rounded p-3 border border-border overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {f.content}
                  </pre>
                  {f.tags && (
                    <div className="flex flex-wrap gap-1">
                      {f.tags.split(",").map((tag: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-xs gap-1">
                          <Tag className="h-2.5 w-2.5" />{tag.trim()}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
