import { useState } from "react";
import { useImportLectures } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Upload, CheckCircle, AlertCircle, BookOpen, Clock, FolderOpen, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getListSubjectsQueryKey } from "@workspace/api-client-react";

const SAMPLE_TEXT = `1. Relations and Functions 01 : Cartesian Product of Sets || Defining Relations | 1h:46m
2. Relations and Functions 02 : More Examples on Relations | 1h:47m
1. Electrostatics 01 : Electric Charge || Properties | 2h
2. Electrostatics 02 : Method of Charging | 1h:53m
1. Solutions 01 : Solute and Solvent || Types of Solutions | 1h:43m
2. Solutions 02 : Types of Solution || Concentration Terms | 1h:52m`;

export default function Import() {
  const [rawText, setRawText] = useState("");
  const [subjectName, setSubjectName] = useState("auto");
  const [result, setResult] = useState<{
    chaptersCreated: number;
    lecturesCreated: number;
    totalMinutes: number;
  } | null>(null);

  const importMutation = useImportLectures();
  const { toast } = useToast();
  const qc = useQueryClient();

  const lineCount = rawText.split("\n").filter(l => l.trim()).length;

  const handleImport = () => {
    if (!rawText.trim()) {
      toast({ title: "No content", description: "Paste lecture data before importing.", variant: "destructive" });
      return;
    }
    importMutation.mutate(
      { data: { rawText, subjectName: subjectName === "auto" ? undefined : subjectName } },
      {
        onSuccess: (data) => {
          setResult(data);
          qc.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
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
        <Card className="lg:col-span-2 bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Paste Lecture List
            </CardTitle>
            <CardDescription>
              Paste lectures from Physics Wallah batch. Use "Auto-detect" to import multiple subjects at once.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Subject Assignment</Label>
              <Select value={subjectName} onValueChange={setSubjectName}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    <span className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Auto-detect (multi-subject)
                    </span>
                  </SelectItem>
                  <SelectItem value="Physics">Physics</SelectItem>
                  <SelectItem value="Chemistry">Chemistry</SelectItem>
                  <SelectItem value="Mathematics">Mathematics</SelectItem>
                </SelectContent>
              </Select>
              {subjectName === "auto" && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-primary" />
                  Chapter names are used to auto-assign subjects. Works great for mixed JEE data.
                </p>
              )}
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
              <Button variant="outline" onClick={() => setRawText(SAMPLE_TEXT)}>
                Load Sample
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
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

          <Card className="bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-primary" />
                Expected Format
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Each line follows the PW batch format:</p>
              <div className="bg-background rounded p-2 font-mono text-xs border border-border leading-relaxed">
                <div className="text-yellow-400">N. Chapter Name NN :</div>
                <div className="text-green-400">Title || Subtitle</div>
                <div className="text-blue-400">| 2h:30m</div>
              </div>
              <ul className="space-y-1 list-disc list-inside">
                <li>Auto-detect assigns correct subjects</li>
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
