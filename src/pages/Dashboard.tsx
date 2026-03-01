import { Brain, BookOpen, Podcast, ArrowRight, Sparkles, Rocket, Target, DollarSign, Megaphone } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import heroDashboard from "@/assets/hero-dashboard.jpg";

const actionCards = [
  {
    title: "Growth Engine",
    description: "Complete revenue architecture: market validation → offer engineering → traffic math → execution roadmap.",
    icon: Rocket,
    href: "/growth",
    highlight: true,
  },
  {
    title: "Analyze a Niche",
    description: "Discover profitable micro-niches with AI-powered market intelligence.",
    icon: Brain,
    href: "/niche",
  },
  {
    title: "Create Research eBook",
    description: "Generate a research-backed digital product with AI writing engine.",
    icon: BookOpen,
    href: "/ebook",
  },
  {
    title: "Convert Podcast to Shorts",
    description: "Turn long-form content into viral short clips automatically.",
    icon: Podcast,
    href: "/shorts",
  },
];

export default function Dashboard() {
  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl"
      >
        <img src={heroDashboard} alt="Creator dashboard hero" className="w-full h-56 object-cover" />
        <div className="absolute inset-0 gradient-primary-full opacity-70" />
        <div className="absolute inset-0 flex flex-col justify-center px-8">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-5 w-5 text-primary-foreground" />
            <span className="text-sm font-medium text-primary-foreground/80">Creator-to-Cash Engine</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-primary-foreground mb-2">
            Build Revenue, Not Just Content.
          </h1>
          <p className="text-primary-foreground/80 max-w-lg">
            Revenue architecture → Offer engineering → Traffic math → Execution roadmap. All AI-powered.
          </p>
          <Link to="/growth" className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-lg bg-primary-foreground/20 backdrop-blur text-primary-foreground text-sm font-medium hover:bg-primary-foreground/30 transition-colors w-fit">
            Launch Growth Engine <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </motion.div>

      {/* Action Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
        {actionCards.map((card, i) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 * (i + 1) }}
          >
            <Link
              to={card.href}
              className={`group block rounded-xl border p-6 shadow-soft transition-all hover:shadow-glow hover:-translate-y-1 ${
                card.highlight ? "border-primary/30 bg-primary/5" : "border-border bg-card"
              }`}
            >
              <div className="gradient-primary inline-flex rounded-lg p-2.5 mb-4">
                <card.icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <h3 className="font-display text-lg font-semibold mb-2">{card.title}</h3>
              <p className="text-sm text-muted-foreground mb-4">{card.description}</p>
              <div className="flex items-center text-sm font-medium text-primary group-hover:gap-2 transition-all">
                Get Started <ArrowRight className="h-4 w-4 ml-1" />
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* Value Props */}
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { icon: Target, title: "Not Another Content Tool", desc: "This solves the real problem: 'No customers.' Revenue architecture, not caption generators." },
          { icon: DollarSign, title: "Math-Based Revenue", desc: "Know exactly how many leads you need daily. No more guessing." },
          { icon: Megaphone, title: "30-Day Execution", desc: "Week-by-week tasks with KPIs. Stop planning, start executing." },
        ].map((v, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-5">
            <v.icon className="h-5 w-5 text-primary mb-3" />
            <h4 className="font-display font-semibold mb-1">{v.title}</h4>
            <p className="text-sm text-muted-foreground">{v.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
