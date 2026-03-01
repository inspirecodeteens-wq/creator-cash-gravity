import { useState } from "react";
import { BookOpen, Wand2, FileText, Download, Loader2, ChevronRight, Bold, Italic, List, Heading } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useUsageLimits } from "@/hooks/useUsageLimits";
import ReactMarkdown from "react-markdown";

type Chapter = {
  title: string;
  description: string;
  content?: string;
  status: "pending" | "generating" | "complete";
};

const pdfThemes = [
  { id: "modern", name: "Modern Clean", bg: "#ffffff", text: "#1a1a2e", accent: "#6366f1" },
  { id: "dark", name: "Dark Professional", bg: "#1a1a2e", text: "#e2e8f0", accent: "#818cf8" },
  { id: "warm", name: "Warm Serif", bg: "#fef7ed", text: "#451a03", accent: "#d97706" },
  { id: "minimal", name: "Minimal", bg: "#fafafa", text: "#171717", accent: "#737373" },
  { id: "ocean", name: "Ocean Blue", bg: "#f0f9ff", text: "#0c4a6e", accent: "#0284c7" },
];

export default function EbookCreator() {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [audience, setAudience] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapter, setActiveChapter] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [exportTheme, setExportTheme] = useState("modern");
  const [tab, setTab] = useState("setup");
  const { checkLimit, trackUsage, getRemaining, isUnlimited } = useUsageLimits();

  const generateStructure = async () => {
    if (!title.trim()) { toast({ title: "Enter a title", variant: "destructive" }); return; }
    if (!checkLimit("ebook_create")) return;

    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-ebook", {
        body: { action: "generate_structure", title, audience },
      });
      if (error) throw error;
      if (data?.error) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      if (data?.chapters) {
        setChapters(data.chapters.map((ch: any) => ({ ...ch, content: "", status: "pending" as const })));
        setTab("editor");
        await trackUsage("ebook_create");
        toast({ title: "Structure generated!", description: `${data.chapters.length} chapters created.` });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const generateChapter = async (index: number) => {
    const ch = chapters[index];
    setChapters((prev) => prev.map((c, i) => i === index ? { ...c, status: "generating" } : c));
    setActiveChapter(index);
    try {
      const { data, error } = await supabase.functions.invoke("generate-ebook", {
        body: { action: "generate_chapter", title, audience, chapterTitle: ch.title, chapterIndex: index, existingContent: ch.content },
      });
      if (error) throw error;
      if (data?.content) {
        setChapters((prev) => prev.map((c, i) => i === index ? { ...c, content: data.content, status: "complete" } : c));
        toast({ title: `Chapter ${index + 1} generated!` });
      }
    } catch (err: any) {
      setChapters((prev) => prev.map((c, i) => i === index ? { ...c, status: "pending" } : c));
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleAIAction = async (action: string) => {
    const ch = chapters[activeChapter];
    if (!ch?.content) { toast({ title: "No content to process", variant: "destructive" }); return; }
    setChapters((prev) => prev.map((c, i) => i === activeChapter ? { ...c, status: "generating" } : c));
    try {
      const { data, error } = await supabase.functions.invoke("generate-ebook", {
        body: { action, title, audience, chapterTitle: ch.title, chapterIndex: activeChapter, existingContent: ch.content },
      });
      if (error) throw error;
      if (data?.content) {
        setChapters((prev) => prev.map((c, i) => i === activeChapter ? { ...c, content: data.content, status: "complete" } : c));
        toast({ title: `Chapter ${action}d!` });
      }
    } catch (err: any) {
      setChapters((prev) => prev.map((c, i) => i === activeChapter ? { ...c, status: "complete" } : c));
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const startEdit = () => {
    setEditContent(chapters[activeChapter]?.content || "");
    setEditMode(true);
  };

  const saveEdit = () => {
    setChapters((prev) => prev.map((c, i) => i === activeChapter ? { ...c, content: editContent, status: "complete" } : c));
    setEditMode(false);
    toast({ title: "Saved!" });
  };

  const insertMarkdown = (prefix: string, suffix: string) => {
    const textarea = document.getElementById("chapter-editor") as HTMLTextAreaElement;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = editContent.slice(start, end);
    const newContent = editContent.slice(0, start) + prefix + selected + suffix + editContent.slice(end);
    setEditContent(newContent);
  };

  const generateAllChapters = async () => {
    for (let i = 0; i < chapters.length; i++) {
      if (chapters[i].status !== "complete") {
        await generateChapter(i);
      }
    }
    toast({ title: "All chapters generated!" });
  };

  const exportPDF = () => {
    const theme = pdfThemes.find((t) => t.id === exportTheme) || pdfThemes[0];
    const allContent = chapters.map((ch, i) => ch.content ? `<h1 style="color:${theme.accent};margin-top:40px;">Chapter ${i + 1}: ${ch.title}</h1>\n${ch.content.replace(/^## /gm, `<h2 style="color:${theme.accent};">`).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>').replace(/^- (.*)/gm, '<li>$1</li>').replace(/\n/g, '<br/>')}` : "").join("\n");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&family=Inter:wght@400;500&display=swap');
body{font-family:'Inter',sans-serif;background:${theme.bg};color:${theme.text};max-width:800px;margin:0 auto;padding:60px 40px;line-height:1.8;}
h1{font-family:'Space Grotesk',sans-serif;font-size:28px;margin-bottom:20px;page-break-before:always;}
h1:first-of-type{page-break-before:avoid;}
h2{font-family:'Space Grotesk',sans-serif;font-size:20px;margin-top:30px;}
li{margin:4px 0 4px 20px;}
.cover{text-align:center;padding:120px 0;page-break-after:always;}
.cover h1{font-size:42px;color:${theme.accent};page-break-before:avoid;}
.cover p{font-size:18px;margin-top:20px;}
</style></head><body>
<div class="cover"><h1>${title}</h1><p>by ${author || "Author"}</p></div>
${allContent}
</body></html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (win) { win.onload = () => { win.print(); }; }
    toast({ title: "PDF Export", description: "Use the print dialog to save as PDF." });
  };

  const currentChapter = chapters[activeChapter];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Research eBook Generator</h1>
        </div>
        <p className="text-muted-foreground">Create a full eBook with AI — generate, edit, and export as PDF.</p>
        {!isUnlimited && (
          <p className="text-xs text-muted-foreground mt-1">{getRemaining("ebook_create")} eBooks remaining this month</p>
        )}
      </motion.div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="bg-muted">
          <TabsTrigger value="setup">Setup</TabsTrigger>
          <TabsTrigger value="editor" disabled={chapters.length === 0}>Editor</TabsTrigger>
          <TabsTrigger value="export" disabled={chapters.length === 0}>Export</TabsTrigger>
        </TabsList>

        <TabsContent value="setup" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">eBook Title</label>
              <Input placeholder="e.g. The Remote Work Playbook" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Author Name</label>
              <Input placeholder="Your name" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Target Audience</label>
              <Input placeholder="e.g. Freelancers & remote workers" value={audience} onChange={(e) => setAudience(e.target.value)} />
            </div>
          </div>
          <Button onClick={generateStructure} disabled={generating || !title.trim()} className="gradient-primary text-primary-foreground hover:opacity-90">
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
            {generating ? "Generating Structure..." : "Generate eBook Structure"}
          </Button>
        </TabsContent>

        <TabsContent value="editor">
          <div className="grid md:grid-cols-[220px_1fr_260px] gap-4 min-h-[550px]">
            <div className="rounded-xl border border-border bg-card p-4 space-y-2 overflow-y-auto max-h-[600px]">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold">Chapters</h3>
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={generateAllChapters}>
                  <Wand2 className="h-3 w-3 mr-1" /> All
                </Button>
              </div>
              {chapters.map((ch, i) => (
                <button key={i} onClick={() => { setActiveChapter(i); setEditMode(false); }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${i === activeChapter ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "hover:bg-muted text-muted-foreground"}`}>
                  <span className="flex items-center gap-2">
                    {ch.status === "generating" ? <Loader2 className="h-3 w-3 animate-spin shrink-0" /> : ch.status === "complete" ? <span className="h-2 w-2 rounded-full bg-green-500 shrink-0" /> : <FileText className="h-3 w-3 shrink-0" />}
                    <span className="truncate">{i + 1}. {ch.title}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-card p-5 overflow-y-auto max-h-[600px]">
              {currentChapter ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-lg font-semibold">Ch. {activeChapter + 1}: {currentChapter.title}</h2>
                    {currentChapter.content && !editMode && <Button variant="outline" size="sm" onClick={startEdit}>Edit</Button>}
                    {editMode && <Button size="sm" onClick={saveEdit} className="gradient-primary text-primary-foreground">Save</Button>}
                  </div>
                  {editMode ? (
                    <div className="space-y-2">
                      <div className="flex gap-1 border-b border-border pb-2">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => insertMarkdown("**", "**")} title="Bold"><Bold className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => insertMarkdown("*", "*")} title="Italic"><Italic className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => insertMarkdown("## ", "")} title="Heading"><Heading className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => insertMarkdown("- ", "")} title="List"><List className="h-3.5 w-3.5" /></Button>
                      </div>
                      <Textarea id="chapter-editor" value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[450px] font-mono text-sm resize-none" />
                    </div>
                  ) : currentChapter.status === "generating" ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="text-center"><Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" /><p className="text-sm text-muted-foreground">Writing chapter...</p></div>
                    </div>
                  ) : currentChapter.content ? (
                    <div className="prose prose-sm max-w-none dark:prose-invert"><ReactMarkdown>{currentChapter.content}</ReactMarkdown></div>
                  ) : (
                    <div className="text-center py-20">
                      <FileText className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
                      <p className="text-sm text-muted-foreground mb-4">Click generate to write this chapter</p>
                      <Button onClick={() => generateChapter(activeChapter)} className="gradient-primary text-primary-foreground hover:opacity-90">
                        <Wand2 className="h-4 w-4 mr-2" /> Generate Chapter
                      </Button>
                    </div>
                  )}
                </>
              ) : <p className="text-sm text-muted-foreground">Select a chapter</p>}
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h3 className="text-sm font-semibold">AI Assistant</h3>
              {currentChapter?.status !== "complete" && (
                <Button onClick={() => generateChapter(activeChapter)} variant="outline" size="sm" className="w-full justify-start" disabled={currentChapter?.status === "generating"}>
                  <Wand2 className="h-3.5 w-3.5 mr-2" /> Generate Chapter
                </Button>
              )}
              {["improve", "expand", "simplify"].map((action) => (
                <Button key={action} onClick={() => handleAIAction(action)} variant="outline" size="sm" className="w-full justify-start capitalize" disabled={!currentChapter?.content || currentChapter?.status === "generating"}>
                  <Wand2 className="h-3.5 w-3.5 mr-2" /> {action}
                </Button>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="export" className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="font-display text-lg font-semibold mb-4">Choose Theme</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
              {pdfThemes.map((theme) => (
                <button key={theme.id} onClick={() => setExportTheme(theme.id)}
                  className={`rounded-xl p-4 border-2 transition-all text-center ${exportTheme === theme.id ? "border-primary shadow-glow" : "border-border hover:border-primary/30"}`}
                  style={{ background: theme.bg }}>
                  <div className="h-2 w-full rounded-full mb-2" style={{ background: theme.accent }} />
                  <span className="text-xs font-medium" style={{ color: theme.text }}>{theme.name}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{chapters.filter((c) => c.status === "complete").length} / {chapters.length} chapters ready</p>
              <Button onClick={exportPDF} disabled={chapters.filter((c) => c.status === "complete").length === 0} className="gradient-primary text-primary-foreground hover:opacity-90">
                <Download className="h-4 w-4 mr-2" /> Export as PDF
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
