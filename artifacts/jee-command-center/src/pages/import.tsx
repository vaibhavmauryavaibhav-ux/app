import { useState } from "react";
import { useImportLectures, useListSubjects } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Upload, CheckCircle, AlertCircle, BookOpen, Clock, FolderOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const SAMPLE_TEXT = `1. Kinematics 01 : Introduction to Motion || Distance & Displacement | 1h:33m
2. Kinematics 02 : Speed & Velocity || Acceleration | 2h:10m
3. Kinematics 03 : Equations of Motion || NO DPP | 1h:45m
4. Laws of Motion 01 : Newton's Laws || Free Body Diagram | 2h:26m
5. Laws of Motion 02 : Friction | 1h:52m`;

export default function Import() {
  const [rawText, setRawText] = useState("");
  const [subjectName, setSubjectName] = useState("Physics");
  const [result, setResult] = useState<{
    chaptersCreated: number;
    lecturesCreated: number;
    totalMinutes: number;
  } | null>(null);

  const { data: subjects } = useListSubjects();
  const importMutation = useImportLectures();
  const { toast } = useToast();

  const lineCount = rawText.split("\n").filter(l => l.trim()).length;

  const handleImport = () => {
    if (!rawText.trim()) {
      toast({ title: "No content", description: "Paste lecture data before importing.", variant: "destructive" });
      return;
    }
    importMutation.mutate(
      { data: { rawText, subjectName } },
      {
        onSuccess: (data) => {
          setResult(data);
          toast({ title: "Import successful!", description: `${data.lecturesCreated} lectures imported across ${data.chaptersCreated} chapters.` });
          setRawText("");
        },
        onError: () => {
          toast({ title: "Import failed", description: "Check your format and try again.", variant: "destructive" });
        },
      }
    );
  };

  const formatHours = (mins: number) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main import card */}
        <Card className="lg:col-span-2 bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Paste Lecture List
            </CardTitle>
            <CardDescription>
              Paste lectures from Physics Wallah batch in the format used in course pages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Subject</Label>
              <Select value={subjectName} onValueChange={setSubjectName}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {subjects?.map(s => (
                    <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                  ))}
                  <SelectItem value="Physics">Physics</SelectItem>
                  <SelectItem value="Chemistry">Chemistry</SelectItem>
                  <SelectItem value="Mathematics">Mathematics</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Raw Lecture Text</Label>
                {lineCount > 0 && (
                  <Badge variant="secondary" className="font-mono text-xs">{lineCount} lines</Badge>
                )}
              </div>
              <Textarea
                className="font-mono text-xs min-h-[280px] resize-y bg-background border-border"
                placeholder={`Paste lectures here...\n\nExample:\n${SAMPLE_TEXT}`}
                value={rawText}
                onChange={e => setRawText(e.target.value)}
              />
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handleImport}
                disabled={importMutation.isPending || !rawText.trim()}
                className="flex-1"
              >
                {importMutation.isPending ? "Importing..." : "Import Lectures"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setRawText(SAMPLE_TEXT)}
              >
                Load Sample
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right column */}
        <div className="space-y-4">
          {/* Result card */}
          {result && (
            <Card className="bg-card border-green-500/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-green-400">
                  <CheckCircle className="h-4 w-4" />
                  Import Complete
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <FolderOpen className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Chapters created:</span>
                  <span className="font-mono font-bold ml-auto">{result.chaptersCreated}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Lectures added:</span>
                  <span className="font-mono font-bold ml-auto">{result.lecturesCreated}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Total content:</span>
                  <span className="font-mono font-bold ml-auto">{formatHours(result.totalMinutes)}</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Format guide */}
          <Card className="bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-primary" />
                Expected Format
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Each line should follow the PW batch format:</p>
              <div className="bg-background rounded p-2 font-mono text-xs border border-border leading-relaxed">
                <div className="text-yellow-400">N. Chapter Name NN :</div>
                <div className="text-green-400">Title || Subtitle</div>
                <div className="text-blue-400">| 2h:30m</div>
              </div>
              <ul className="space-y-1 list-disc list-inside">
                <li>Chapter + lecture number auto-detected</li>
                <li>Duration parsed (1h:30m, 45m, 2h)</li>
                <li>Tags: NO DPP, Extra Lecture, Recorded</li>
                <li>Duplicate lectures are skipped</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
