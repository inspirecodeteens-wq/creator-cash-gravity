import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Rocket,
  Brain,
  BookOpen,
  Podcast,
  Image,
  CalendarDays,
  FolderKanban,
  Settings,
  CreditCard,
  LogOut,
  Sparkles,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

const mainNav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Growth Engine", url: "/growth", icon: Rocket },
  { title: "Niche Intelligence", url: "/niche", icon: Brain },
  { title: "Create eBook", url: "/ebook", icon: BookOpen },
  { title: "Podcast → Shorts", url: "/shorts", icon: Podcast },
  { title: "Thumbnail Studio", url: "/thumbnails", icon: Image },
  { title: "Content Planner", url: "/planner", icon: CalendarDays },
  { title: "My Projects", url: "/projects", icon: FolderKanban },
];

const bottomNav = [
  { title: "Settings", url: "/settings", icon: Settings },
  { title: "Billing", url: "/billing", icon: CreditCard },
];

export function AppSidebar() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "Creator";
  const name = session?.user?.user_metadata?.full_name ?? email.split("@")[0];
  const [userPlan, setUserPlan] = useState("free");

  useEffect(() => {
    if (!session?.user?.id) return;
    supabase
      .from("profiles")
      .select("plan, status, plan_expiry_date")
      .eq("id", session.user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          if (data.status === "expired" || (data.plan_expiry_date && new Date(data.plan_expiry_date) < new Date())) {
            setUserPlan("free");
          } else {
            setUserPlan(data.plan);
          }
        }
      });
  }, [session?.user?.id]);

  const planLabel = userPlan === "business" ? "Business Plan" : userPlan === "pro" ? "Pro Plan" : "Free Plan";

  return (
    <Sidebar className="border-r border-sidebar-border">
      <div className="flex items-center gap-2 px-6 py-5">
        <div className="gradient-primary rounded-lg p-1.5">
          <Sparkles className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="font-display text-lg font-bold tracking-tight">
          Creator<span className="gradient-text">Cash</span>
        </span>
      </div>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end={item.url === "/"} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-accent-foreground">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {bottomNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-accent-foreground">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <div className="gradient-primary flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-primary-foreground">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{name}</p>
            <p className="text-xs text-muted-foreground truncate capitalize">{planLabel}</p>
          </div>
          <button onClick={signOut} className="text-muted-foreground hover:text-foreground transition-colors">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
