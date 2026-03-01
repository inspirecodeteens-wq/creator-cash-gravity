import { FolderKanban, Plus, BookOpen, Podcast, Image } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

const typeIcons: Record<string, any> = { eBook: BookOpen, Shorts: Podcast, Thumbnail: Image };

const projects = [
  { title: "Productivity Hacks eBook", type: "eBook", date: "Feb 23, 2026", status: "Draft" },
  { title: "Marketing Podcast Clips", type: "Shorts", date: "Feb 20, 2026", status: "Complete" },
  { title: "Fitness Niche Analysis", type: "eBook", date: "Feb 18, 2026", status: "Draft" },
  { title: "Tech Review Thumbnails", type: "Thumbnail", date: "Feb 15, 2026", status: "Complete" },
];

export default function Projects() {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="gradient-primary rounded-lg p-2">
            <FolderKanban className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">My Projects</h1>
        </div>
        <Button className="gradient-primary text-primary-foreground hover:opacity-90">
          <Plus className="h-4 w-4 mr-2" /> New Project
        </Button>
      </motion.div>

      <div className="grid md:grid-cols-2 gap-4">
        {projects.map((p) => {
          const Icon = typeIcons[p.type] || FolderKanban;
          return (
            <div key={p.title} className="rounded-xl border border-border bg-card p-5 shadow-soft hover:shadow-glow transition-shadow cursor-pointer">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium gradient-primary text-primary-foreground px-2.5 py-1 rounded-full">{p.type}</span>
                <span className="text-xs text-muted-foreground">{p.date}</span>
              </div>
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-muted-foreground" />
                <div>
                  <h4 className="font-medium">{p.title}</h4>
                  <p className="text-xs text-muted-foreground">{p.status}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
