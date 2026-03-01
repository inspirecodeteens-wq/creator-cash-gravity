import { useState } from "react";
import { Podcast, FileText, Scissors, Sparkles, Loader2, Copy, Check, TrendingUp, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useUsageLimits } from "@/hooks/useUsageLimits";

type Clip = {
  title: string;
  hook: string;
  content: string;
  duration: string;
  score: number;
  platform: string;
  reason: string;
};

export default function PodcastShorts() {
  const [transcript, setTranscript] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const [summary, setSummary] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [inputMode, setInputMode] = useState<"transcript" | "url">("transcript");
  const { checkLimit, trackUsage, getRemaining, isUnlimited } = useUsageLimits();

  const handleExtract = async () => {
    if (inputMode === "transcript" && transcript.trim().length < 50) {
      toast({ title: "Too short", description: "Paste at least 50 characters of transcript.", variant: "destructive" });
      return;
    }
    if (inputMode === "url" && !youtubeUrl.trim()) {
      toast({ title: "Enter URL", description: "Paste a YouTube video URL.", variant: "destructive" });
      return;
    }
    if (!checkLimit("podcast_shorts")) return;

    setLoading(true);
    setClips([]);
    try {
      const body = inputMode === "url" ? { youtubeUrl } : { transcript };
      const { data, error } = await supabase.functions.invoke("process-shorts", { body });
      if (error) throw error;
      if (data?.error) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      if (data?.clips) {
        setClips(data.clips);
        setSummary(data.summary || "");
        await trackUsage("podcast_shorts");
        toast({ title: "Clips extracted!", description: `Found ${data.clips.length} viral clips.` });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copyClip = (clip: Clip, index: number) => {
    const text = `🎬 ${clip.title}\n\n🎣 Hook: "${clip.hook}"\n\n${clip.content}\n\n📱 Best for: ${clip.platform} | ⏱ ${clip.duration}`;
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
    toast({ title: "Copied!" });
  };

  const downloadClipScript = (clip: Clip) => {
    const text = `🎬 ${clip.title}\n\n🎣 HOOK: "${clip.hook}"\n\n📝 SCRIPT:\n${clip.content}\n\n📱 Platform: ${clip.platform}\n⏱ Duration: ${clip.duration}\n📊 Virality Score: ${clip.score}/100\n💡 Why it works: ${clip.reason}`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `short-clip-${clip.title.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 30)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const platformColors: Record<string, string> = {
    TikTok: "bg-pink-500/10 text-pink-600 border-pink-500/20",
    "YouTube Shorts": "bg-red-500/10 text-red-600 border-red-500/20",
    "Instagram Reels": "bg-purple-500/10 text-purple-600 border-purple-500/20",
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <Podcast className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Podcast → Shorts Engine</h1>
        </div>
        <p className="text-muted-foreground">Paste a transcript or YouTube URL and AI will extract viral short-form clips.</p>
        {!isUnlimited && (
          <p className="text-xs text-muted-foreground mt-1">{getRemaining("podcast_shorts")} conversions remaining this month</p>
        )}
      </motion.div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-4">
        <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as any)}>
          <TabsList className="bg-muted mb-3">
            <TabsTrigger value="transcript"><FileText className="h-3.5 w-3.5 mr-1.5" /> Paste Transcript</TabsTrigger>
            <TabsTrigger value="url"><Link2 className="h-3.5 w-3.5 mr-1.5" /> YouTube URL</TabsTrigger>
          </TabsList>

          <TabsContent value="transcript">
            <Textarea
              placeholder="Paste your full podcast transcript, interview text, or long-form video script here... (minimum 50 characters)"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={8}
              className="resize-none text-sm"
            />
            <p className="text-xs text-muted-foreground mt-2">{transcript.length} characters</p>
          </TabsContent>

          <TabsContent value="url">
            <Input
              placeholder="https://www.youtube.com/watch?v=..."
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              className="text-base"
            />
            <p className="text-xs text-muted-foreground mt-2">AI will analyze the video content and find the best moments for shorts</p>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end">
          <Button
            onClick={handleExtract}
            disabled={loading || (inputMode === "transcript" ? transcript.trim().length < 50 : !youtubeUrl.trim())}
            className="gradient-primary text-primary-foreground hover:opacity-90"
          >
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Scissors className="h-4 w-4 mr-2" />}
            {loading ? "Extracting Clips..." : "Extract Viral Clips"}
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">AI is finding viral moments in your content...</p>
          </div>
        </div>
      )}

      {clips.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {summary && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-soft">
              <p className="text-sm text-muted-foreground">{summary}</p>
            </div>
          )}

          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" /> {clips.length} Viral Clips Found
          </h2>

          <div className="space-y-4">
            {clips.map((clip, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                className="rounded-xl border border-border bg-card p-5 shadow-soft hover:shadow-glow transition-shadow">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="gradient-primary text-primary-foreground text-xs font-bold px-2.5 py-1 rounded-full">{clip.duration}</span>
                    <Badge variant="outline" className={platformColors[clip.platform] || ""}>{clip.platform}</Badge>
                    <div className="flex items-center gap-1 text-sm font-semibold">
                      <TrendingUp className="h-3.5 w-3.5 text-accent" />
                      {clip.score}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => copyClip(clip, i)} className="shrink-0">
                      {copiedIndex === i ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => downloadClipScript(clip)} className="shrink-0 text-xs">
                      Download
                    </Button>
                  </div>
                </div>
                <h4 className="font-medium mb-1">{clip.title}</h4>
                <p className="text-sm text-primary italic mb-2">🎣 "{clip.hook}"</p>
                <p className="text-sm text-muted-foreground mb-2 line-clamp-3">{clip.content}</p>
                <p className="text-xs text-muted-foreground">💡 {clip.reason}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
