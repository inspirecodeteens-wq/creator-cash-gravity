import { Settings, User, Bell, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";

export default function SettingsPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <Settings className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Settings</h1>
        </div>
      </motion.div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-4">
        <h3 className="font-display font-semibold flex items-center gap-2"><User className="h-4 w-4" /> Profile</h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Name</label>
            <Input placeholder="Your name" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Input placeholder="you@example.com" type="email" />
          </div>
        </div>
        <Button className="gradient-primary text-primary-foreground hover:opacity-90">Save Changes</Button>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-4">
        <h3 className="font-display font-semibold flex items-center gap-2"><Bell className="h-4 w-4" /> Notifications</h3>
        <p className="text-sm text-muted-foreground">Manage your email and in-app notification preferences.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-4">
        <h3 className="font-display font-semibold flex items-center gap-2"><Shield className="h-4 w-4" /> Security</h3>
        <p className="text-sm text-muted-foreground">Update your password and security settings.</p>
        <Button variant="outline">Change Password</Button>
      </div>
    </div>
  );
}
