import { useState, useRef, useCallback } from "react";
import { Image, Upload, Wand2, Type, Download, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useUsageLimits } from "@/hooks/useUsageLimits";

type TextOverlay = {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontWeight: string;
};

export default function ThumbnailStudio() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("bold");
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<TextOverlay[]>([]);
  const [newText, setNewText] = useState("");
  const [fontSize, setFontSize] = useState(48);
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [fontWeight, setFontWeight] = useState("bold");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { checkLimit, trackUsage, getRemaining, isUnlimited } = useUsageLimits();

  const handleGenerate = async () => {
    if (!prompt.trim()) { toast({ title: "Enter a prompt", variant: "destructive" }); return; }
    if (!checkLimit("ai_image")) return;

    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-thumbnail", {
        body: { prompt, style },
      });
      if (error) throw error;
      if (data?.error) { toast({ title: "Generation failed", description: data.error, variant: "destructive" }); return; }
      if (data?.image) {
        setGeneratedImage(data.image);
        setOverlays([]);
        await trackUsage("ai_image");
        toast({ title: "Thumbnail generated!" });
      } else {
        toast({ title: "No image returned", description: "Try a different prompt.", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to generate", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const handleAddText = () => {
    if (!newText.trim()) return;
    setOverlays((prev) => [...prev, { text: newText, x: 50, y: 50 + prev.length * 60, fontSize, color: textColor, fontWeight }]);
    setNewText("");
  };

  const handleRemoveOverlay = (index: number) => {
    setOverlays((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExport = useCallback(async () => {
    if (!checkLimit("thumbnail_export")) return;
    const canvas = canvasRef.current;
    if (!canvas || !generatedImage) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = async () => {
      canvas.width = 1280;
      canvas.height = 720;
      ctx.drawImage(img, 0, 0, 1280, 720);

      overlays.forEach((overlay) => {
        ctx.font = `${overlay.fontWeight} ${overlay.fontSize}px 'Space Grotesk', sans-serif`;
        ctx.fillStyle = overlay.color;
        ctx.shadowColor = "rgba(0,0,0,0.7)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        // Stroke for better readability
        ctx.strokeStyle = "rgba(0,0,0,0.9)";
        ctx.lineWidth = 3;
        ctx.strokeText(overlay.text, overlay.x, overlay.y + overlay.fontSize);
        ctx.fillText(overlay.text, overlay.x, overlay.y + overlay.fontSize);
        ctx.shadowColor = "transparent";
      });

      const link = document.createElement("a");
      link.download = "thumbnail.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      await trackUsage("thumbnail_export");
      toast({ title: "Exported!", description: "Thumbnail saved as PNG." });
    };
    img.src = generatedImage;
  }, [generatedImage, overlays, checkLimit, trackUsage]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { setGeneratedImage(ev.target?.result as string); setOverlays([]); };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <canvas ref={canvasRef} className="hidden" />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <Image className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Thumbnail Studio</h1>
        </div>
        <p className="text-muted-foreground">Create professional MrBeast-style thumbnails with AI — describe it, generate, customize, export.</p>
        {!isUnlimited && (
          <p className="text-xs text-muted-foreground mt-1">{getRemaining("ai_image")} AI images · {getRemaining("thumbnail_export")} exports remaining</p>
        )}
      </motion.div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-4">
        <Textarea placeholder="Describe your thumbnail... e.g. 'A shocked face looking at a pile of money, dramatic lighting, MrBeast style'" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} className="text-base resize-none" />
        <div className="flex flex-wrap gap-3 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Style</label>
            <Select value={style} onValueChange={setStyle}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bold">MrBeast Bold</SelectItem>
                <SelectItem value="minimal">Minimal & Clean</SelectItem>
                <SelectItem value="cinematic">Cinematic</SelectItem>
                <SelectItem value="gradient">Modern Gradient</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleGenerate} disabled={generating || !prompt.trim()} className="gradient-primary text-primary-foreground hover:opacity-90">
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
            {generating ? "Generating..." : "Generate Thumbnail"}
          </Button>
          <label className="cursor-pointer">
            <Button variant="outline" size="sm" asChild><span><Upload className="h-4 w-4 mr-1.5" /> Upload Image</span></Button>
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
          </label>
        </div>
      </div>

      <div className="grid md:grid-cols-[1fr_280px] gap-6">
        <div className="rounded-xl border border-border bg-card shadow-soft overflow-hidden">
          <div className="aspect-video bg-muted relative flex items-center justify-center">
            {generatedImage ? (
              <div className="relative w-full h-full">
                <img src={generatedImage} alt="Generated thumbnail" className="w-full h-full object-cover" />
                {overlays.map((overlay, i) => (
                  <div key={i} className="absolute cursor-pointer group" style={{ left: overlay.x, top: overlay.y, fontSize: `${overlay.fontSize * 0.5}px`, color: overlay.color, fontWeight: overlay.fontWeight, fontFamily: "'Space Grotesk', sans-serif", textShadow: "2px 2px 8px rgba(0,0,0,0.7), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000" }}
                    onClick={() => handleRemoveOverlay(i)} title="Click to remove">
                    {overlay.text}
                    <span className="hidden group-hover:inline text-xs ml-1 text-destructive">✕</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center">
                <Sparkles className="h-16 w-16 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">Enter a prompt above and click Generate</p>
              </div>
            )}
            {generating && (
              <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                <div className="text-center"><Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-2" /><p className="text-sm text-muted-foreground">Creating your thumbnail...</p></div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-1.5"><Type className="h-3.5 w-3.5" /> Text Overlay</h3>
            <Input placeholder="Text to add..." value={newText} onChange={(e) => setNewText(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Size</label>
                <Input type="number" value={fontSize} onChange={(e) => setFontSize(+e.target.value)} min={16} max={120} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Color</label>
                <div className="flex gap-1">
                  <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-8 h-9 rounded cursor-pointer border-0" />
                  <Input value={textColor} onChange={(e) => setTextColor(e.target.value)} className="flex-1" />
                </div>
              </div>
            </div>
            <Select value={fontWeight} onValueChange={setFontWeight}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="bold">Bold</SelectItem>
                <SelectItem value="900">Extra Bold</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleAddText} variant="outline" size="sm" className="w-full" disabled={!newText.trim()}>
              <Type className="h-3.5 w-3.5 mr-1.5" /> Add Text
            </Button>
          </div>

          {overlays.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <h3 className="text-sm font-semibold">Text Layers</h3>
              {overlays.map((o, i) => (
                <div key={i} className="flex items-center justify-between text-sm bg-muted rounded-lg px-3 py-1.5">
                  <span className="truncate mr-2">{o.text}</span>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => handleRemoveOverlay(i)}>✕</Button>
                </div>
              ))}
            </div>
          )}

          <Button className="w-full gradient-primary text-primary-foreground hover:opacity-90" onClick={handleExport} disabled={!generatedImage}>
            <Download className="h-4 w-4 mr-2" /> Export PNG
          </Button>
        </div>
      </div>
    </div>
  );
}
