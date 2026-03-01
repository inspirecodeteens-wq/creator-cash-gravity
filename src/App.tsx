import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import Dashboard from "./pages/Dashboard";
import GrowthEngine from "./pages/GrowthEngine";
import NicheIntelligence from "./pages/NicheIntelligence";
import EbookCreator from "./pages/EbookCreator";
import PodcastShorts from "./pages/PodcastShorts";
import ThumbnailStudio from "./pages/ThumbnailStudio";
import ContentPlanner from "./pages/ContentPlanner";
import Projects from "./pages/Projects";
import SettingsPage from "./pages/SettingsPage";
import Pricing from "./pages/Pricing";
import AuthPage from "./pages/AuthPage";
import NotFound from "./pages/NotFound";
import AdminPanel from "./pages/AdminPanel";
import UpgradeChat from "./pages/UpgradeChat";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient();

function ProtectedRoutes() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/growth" element={<GrowthEngine />} />
        <Route path="/niche" element={<NicheIntelligence />} />
        <Route path="/ebook" element={<EbookCreator />} />
        <Route path="/shorts" element={<PodcastShorts />} />
        <Route path="/thumbnails" element={<ThumbnailStudio />} />
        <Route path="/planner" element={<ContentPlanner />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/billing" element={<Pricing />} />
        <Route path="/upgrade-chat" element={<UpgradeChat />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppLayout>
  );
}

function AuthGate() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (session) {
    return <Navigate to="/" replace />;
  }

  return <AuthPage />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<AuthGate />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
