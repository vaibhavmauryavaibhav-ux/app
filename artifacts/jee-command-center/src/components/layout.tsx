import { Link, useLocation } from "wouter";
import { useGetSettings } from "@workspace/api-client-react";
import {
  LayoutDashboard, Calendar, Upload, Atom, TestTube2, FunctionSquare,
  Repeat, BarChart2, LibrarySquare, BookOpen, HelpCircle, Settings,
  Swords, CalendarDays, Music2, Play, Pause, SkipForward, SkipBack,
  Volume2, VolumeX, Upload as UploadIcon, X, ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useRef, useCallback, useEffect } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  color?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/daily", label: "Daily Command", icon: CalendarDays },
  { href: "/elo", label: "ELO Rank", icon: Swords },
  { href: "/calendar", label: "Planner", icon: Calendar },
  { href: "/revisions", label: "Revisions", icon: Repeat },
  { href: "/analytics", label: "Analytics", icon: BarChart2 },
  { href: "/questions", label: "Questions", icon: HelpCircle },
  { href: "/formulas", label: "Formulas", icon: BookOpen },
  { href: "/backlog", label: "Backlog", icon: LibrarySquare },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
];

const SUBJECT_ITEMS: NavItem[] = [
  { href: "/subject/1", label: "Physics", icon: Atom, color: "#3b82f6" },
  { href: "/subject/2", label: "Chemistry", icon: TestTube2, color: "#10b981" },
  { href: "/subject/3", label: "Mathematics", icon: FunctionSquare, color: "#f59e0b" },
];

interface Track {
  name: string;
  url: string;
}

function MP3Player() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentTrack = tracks[currentIndex];

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const newTracks: Track[] = [];
    Array.from(files).forEach(file => {
      if (file.type.startsWith("audio/") || file.name.endsWith(".mp3")) {
        newTracks.push({ name: file.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(file) });
      }
    });
    if (newTracks.length > 0) {
      setTracks(prev => [...prev, ...newTracks]);
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audio.src = currentTrack.url;
    if (isPlaying) audio.play().catch(() => {});
  }, [currentIndex, currentTrack]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) { audio.pause(); setIsPlaying(false); }
    else { audio.play().then(() => setIsPlaying(true)).catch(() => {}); }
  };

  const skip = (dir: -1 | 1) => {
    if (tracks.length === 0) return;
    const next = (currentIndex + dir + tracks.length) % tracks.length;
    setCurrentIndex(next);
    setIsPlaying(true);
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setProgress(audio.currentTime);
    setDuration(audio.duration || 0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Number(e.target.value);
  };

  const removeTrack = (idx: number) => {
    setTracks(prev => {
      URL.revokeObjectURL(prev[idx].url);
      const next = prev.filter((_, i) => i !== idx);
      if (currentIndex >= next.length) setCurrentIndex(Math.max(0, next.length - 1));
      return next;
    });
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-2 min-w-[260px]">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => { if (currentIndex < tracks.length - 1) skip(1); else setIsPlaying(false); }}
        onLoadedMetadata={handleTimeUpdate}
      />

      {tracks.length === 0 ? (
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors border border-dashed border-border rounded-lg px-3 py-1.5"
        >
          <Music2 className="h-3.5 w-3.5" />
          <span>Load MP3</span>
        </button>
      ) : (
        <div className="flex flex-col gap-1 min-w-[240px]">
          <div className="flex items-center gap-1.5">
            <button onClick={() => skip(-1)} className="text-muted-foreground hover:text-foreground transition-colors">
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button onClick={togglePlay} className="h-7 w-7 rounded-full bg-primary/20 hover:bg-primary/30 flex items-center justify-center text-primary transition-colors">
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
            </button>
            <button onClick={() => skip(1)} className="text-muted-foreground hover:text-foreground transition-colors">
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate max-w-[100px]" title={currentTrack?.name}>
                {currentTrack?.name ?? "No track"}
              </div>
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span>{fmt(progress)}</span>
                <span>/</span>
                <span>{fmt(duration)}</span>
              </div>
            </div>

            <button onClick={() => setMuted(!muted)} className="text-muted-foreground hover:text-foreground transition-colors">
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-muted-foreground hover:text-foreground transition-colors"
              title="Add more files"
            >
              <UploadIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={progress}
              onChange={handleSeek}
              className="flex-1 h-1 accent-primary cursor-pointer"
            />
          </div>
          <div className="flex gap-1 max-w-[240px] overflow-x-auto pb-0.5 scrollbar-none">
            {tracks.map((t, i) => (
              <div key={i} className={`flex items-center gap-0.5 shrink-0 text-[10px] rounded px-1.5 py-0.5 cursor-pointer ${i === currentIndex ? "bg-primary/20 text-primary" : "bg-secondary/50 text-muted-foreground hover:text-foreground"}`}
                onClick={() => { setCurrentIndex(i); setIsPlaying(true); }}>
                <span className="max-w-[60px] truncate">{t.name}</span>
                <button onClick={e => { e.stopPropagation(); removeTrack(i); }} className="hover:text-destructive ml-0.5">
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.flac,.wav,.ogg"
        multiple
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />
    </div>
  );
}

function DockItem({ item, isActive }: { item: NavItem; isActive: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link href={item.href}>
          <div className={cn(
            "flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl cursor-pointer transition-all duration-200 group",
            isActive
              ? "bg-primary/20 text-primary scale-110"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5 hover:scale-105"
          )}>
            <item.icon className="h-5 w-5" style={item.color && isActive ? { color: item.color } : undefined} />
          </div>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: settings } = useGetSettings();

  const pageTitle = [
    ...NAV_ITEMS,
    ...SUBJECT_ITEMS,
    { href: "/elo", label: "ELO Rank" },
    { href: "/calendar", label: "Planner" },
  ].find(n => location.startsWith(n.href) && (n.href !== "/" || location === "/"))?.label || "Command Center";

  return (
    <div className="flex flex-col h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Top header */}
      <header className="h-12 border-b border-border flex items-center px-6 bg-card/50 backdrop-blur-sm shrink-0 z-10">
        <span className="font-bold text-sm text-primary font-mono tracking-tight uppercase mr-6">JEE Command</span>
        <h1 className="text-sm font-semibold font-mono text-muted-foreground">{pageTitle}</h1>
        {settings && (
          <div className="ml-auto flex items-center gap-3">
            <div className="text-xs font-mono text-muted-foreground">
              ELO: <span className="text-primary font-bold">{settings.currentElo ?? 1200}</span>
            </div>
          </div>
        )}
      </header>

      {/* Main content with bottom padding for dock */}
      <main className="flex-1 overflow-y-auto p-5 pb-28 bg-background">
        {children}
      </main>

      {/* Bottom Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1
        bg-card/90 backdrop-blur-xl border border-border/80 rounded-2xl px-3 py-1.5 shadow-2xl
        max-w-[95vw] overflow-x-auto">

        {/* Main navigation */}
        <div className="flex items-center gap-0.5">
          {NAV_ITEMS.slice(0, 6).map(item => (
            <DockItem key={item.href} item={item} isActive={item.href === "/" ? location === "/" : location.startsWith(item.href)} />
          ))}
        </div>

        {/* Divider */}
        <div className="w-px h-8 bg-border mx-1.5 shrink-0" />

        {/* Subjects */}
        <div className="flex items-center gap-0.5">
          {SUBJECT_ITEMS.map(item => (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>
                <Link href={item.href}>
                  <div className={cn(
                    "flex items-center justify-center h-8 w-8 rounded-xl cursor-pointer transition-all duration-200",
                    location.startsWith(item.href)
                      ? "scale-110"
                      : "hover:scale-105 hover:bg-white/5"
                  )} style={{ color: item.color }}>
                    <item.icon className="h-4.5 w-4.5" />
                  </div>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">{item.label}</TooltipContent>
            </Tooltip>
          ))}
        </div>

        {/* Divider */}
        <div className="w-px h-8 bg-border mx-1.5 shrink-0" />

        {/* More nav items */}
        <div className="flex items-center gap-0.5">
          {NAV_ITEMS.slice(6).map(item => (
            <DockItem key={item.href} item={item} isActive={location.startsWith(item.href)} />
          ))}
        </div>

        {/* Divider */}
        <div className="w-px h-8 bg-border mx-1.5 shrink-0" />

        {/* MP3 Player */}
        <MP3Player />
      </div>
    </div>
  );
}
