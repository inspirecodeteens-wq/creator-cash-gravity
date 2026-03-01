import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { Loader2, Users, LogOut, Search, CalendarIcon, Shield, Lock, MessageSquare, Send } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

type Profile = {
  id: string;
  name: string | null;
  email: string | null;
  plan: "free" | "pro" | "business";
  plan_start_date: string | null;
  plan_expiry_date: string | null;
  status: "active" | "expired";
  created_at: string;
};

type Conversation = {
  user_id: string;
  last_message: string;
  last_at: string;
  unread: number;
  profile?: { id: string; name: string; email: string; plan: string };
  messages: any[];
};

export default function AdminPanel() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [adminPass, setAdminPass] = useState("");

  useEffect(() => {
    const stored = sessionStorage.getItem("_admin_pass");
    if (stored) { setAdminPass(stored); setAuthenticated(true); }
  }, []);

  const handleLogin = async () => {
    setVerifying(true);
    const { data } = await supabase.functions.invoke("admin-manage-user", {
      body: { action: "verify_password", password },
    });
    if (data?.success) {
      sessionStorage.setItem("_admin_pass", password);
      setAdminPass(password);
      setAuthenticated(true);
    } else {
      toast({ title: "Invalid Credentials", variant: "destructive" });
    }
    setVerifying(false);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("_admin_pass");
    setAuthenticated(false);
    setAdminPass("");
    setPassword("");
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#F8F9FB" }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="w-full max-w-sm" style={{ border: "1px solid #E5E7EB" }}>
            <CardContent className="pt-6 space-y-5">
              <div className="text-center space-y-2">
                <div className="mx-auto w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: "#2563EB" }}>
                  <Lock className="h-6 w-6 text-white" />
                </div>
                <h1 className="text-xl font-semibold" style={{ color: "#111827" }}>Admin Access</h1>
                <p className="text-sm" style={{ color: "#6B7280" }}>Enter admin password to continue</p>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); handleLogin(); }} className="space-y-3">
                <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
                <Button type="submit" className="w-full" disabled={!password || verifying} style={{ background: "#2563EB", color: "#fff" }}>
                  {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Login"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return <AdminDashboard adminPass={adminPass} onLogout={handleLogout} />;
}

function AdminDashboard({ adminPass, onLogout }: { adminPass: string; onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<"users" | "chat">("users");
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [plan, setPlan] = useState("pro");
  const [duration, setDuration] = useState("30");
  const [customDate, setCustomDate] = useState<Date | undefined>();
  const [saving, setSaving] = useState(false);

  // Chat state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const invoke = (body: Record<string, unknown>) =>
    supabase.functions.invoke("admin-manage-user", { body: { ...body, _adminPass: adminPass } });

  const invokeChat = (body: Record<string, unknown>) =>
    supabase.functions.invoke("admin-chat", { body: { ...body, _adminPass: adminPass } });

  const fetchUsers = async () => {
    setLoadingUsers(true);
    const { data } = await invoke({ action: "get_users" });
    if (data?.users) setUsers(data.users);
    setLoadingUsers(false);
  };

  const fetchConversations = async () => {
    setLoadingChats(true);
    const { data } = await invokeChat({ action: "admin_get_conversations" });
    if (data?.conversations) setConversations(data.conversations);
    setLoadingChats(false);
  };

  useEffect(() => {
    invoke({ action: "check_expiry_all" }).then(() => fetchUsers());
    fetchConversations();

    // Poll for new messages every 10s
    const interval = setInterval(fetchConversations, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv, conversations]);

  const filteredUsers = users.filter(
    (u) => (u.name?.toLowerCase() || "").includes(search.toLowerCase()) || (u.email?.toLowerCase() || "").includes(search.toLowerCase())
  );

  const handleManage = (user: Profile) => {
    setSelectedUser(user);
    setPlan(user.plan === "free" ? "pro" : user.plan);
    setDuration("30");
    setCustomDate(undefined);
    setModalOpen(true);
  };

  const handleGiveAccess = async () => {
    if (!selectedUser) return;
    setSaving(true);
    const body: Record<string, unknown> = { action: "update_plan", userId: selectedUser.id, plan };
    if (duration === "custom" && customDate) body.customDate = customDate.toISOString();
    else body.durationDays = parseInt(duration);
    const { error } = await invoke(body);
    if (error) toast({ title: "Error", description: "Failed to update plan", variant: "destructive" });
    else { toast({ title: "Success", description: `Plan updated to ${plan}` }); setModalOpen(false); fetchUsers(); }
    setSaving(false);
  };

  const handleDowngrade = async () => {
    if (!selectedUser) return;
    setSaving(true);
    const { error } = await invoke({ action: "update_plan", userId: selectedUser.id, plan: "free" });
    if (error) toast({ title: "Error", variant: "destructive" });
    else { toast({ title: "Downgraded" }); setModalOpen(false); fetchUsers(); }
    setSaving(false);
  };

  const handleSendChat = async () => {
    if (!chatMessage.trim() || !activeConv) return;
    setSendingChat(true);
    const { error } = await invokeChat({ action: "admin_send_message", userId: activeConv, message: chatMessage.trim() });
    if (error) toast({ title: "Failed to send", variant: "destructive" });
    else { setChatMessage(""); await fetchConversations(); }
    setSendingChat(false);
  };

  const handleOpenConv = async (userId: string) => {
    setActiveConv(userId);
    await invokeChat({ action: "admin_mark_read", userId });
    fetchConversations();
  };

  const activeConvData = conversations.find((c) => c.user_id === activeConv);
  const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0);
  const planColors: Record<string, string> = { free: "#6B7280", pro: "#2563EB", business: "#7C3AED" };

  return (
    <div className="flex min-h-screen" style={{ background: "#F8F9FB" }}>
      {/* Sidebar */}
      <aside className="w-64 border-r flex flex-col justify-between p-4 shrink-0 max-md:hidden" style={{ background: "#fff", borderColor: "#E5E7EB" }}>
        <div>
          <div className="flex items-center gap-2 mb-8 px-2">
            <Shield className="h-6 w-6" style={{ color: "#2563EB" }} />
            <span className="font-semibold text-lg" style={{ color: "#111827" }}>Admin Panel</span>
          </div>
          <nav className="space-y-1">
            <Button
              variant="ghost"
              className={`w-full justify-start gap-2 font-medium ${activeTab === "users" ? "" : "text-muted-foreground"}`}
              style={activeTab === "users" ? { color: "#2563EB", background: "#EFF6FF" } : {}}
              onClick={() => setActiveTab("users")}
            >
              <Users className="h-4 w-4" /> Users
            </Button>
            <Button
              variant="ghost"
              className={`w-full justify-start gap-2 font-medium ${activeTab === "chat" ? "" : "text-muted-foreground"}`}
              style={activeTab === "chat" ? { color: "#2563EB", background: "#EFF6FF" } : {}}
              onClick={() => setActiveTab("chat")}
            >
              <MessageSquare className="h-4 w-4" /> Chat
              {totalUnread > 0 && (
                <span className="ml-auto text-xs font-bold text-white rounded-full w-5 h-5 flex items-center justify-center" style={{ background: "#DC2626" }}>
                  {totalUnread}
                </span>
              )}
            </Button>
          </nav>
        </div>
        <Button variant="ghost" className="w-full justify-start gap-2" style={{ color: "#DC2626" }} onClick={onLogout}>
          <LogOut className="h-4 w-4" /> Logout
        </Button>
      </aside>

      {/* Main */}
      <main className="flex-1 p-4 md:p-8 min-w-0">
        <div className="md:hidden flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5" style={{ color: "#2563EB" }} />
            <span className="font-semibold" style={{ color: "#111827" }}>Admin</span>
          </div>
          <div className="flex gap-2">
            <Button variant={activeTab === "users" ? "default" : "ghost"} size="sm" onClick={() => setActiveTab("users")}>Users</Button>
            <Button variant={activeTab === "chat" ? "default" : "ghost"} size="sm" onClick={() => setActiveTab("chat")}>
              Chat {totalUnread > 0 && <span className="ml-1 text-xs">({totalUnread})</span>}
            </Button>
            <Button variant="ghost" size="icon" onClick={onLogout}><LogOut className="h-4 w-4" style={{ color: "#DC2626" }} /></Button>
          </div>
        </div>

        {activeTab === "users" && (
          <Card style={{ border: "1px solid #E5E7EB" }}>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <CardTitle className="text-xl" style={{ color: "#111827" }}>All Users</CardTitle>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "#9CA3AF" }} />
                <Input placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
            </CardHeader>
            <CardContent>
              {loadingUsers ? (
                <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "#2563EB" }} /></div>
              ) : (
                <div className="overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Expiry</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="text-center py-8" style={{ color: "#9CA3AF" }}>No users found</TableCell></TableRow>
                      ) : filteredUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium" style={{ color: "#111827" }}>{u.name || "—"}</TableCell>
                          <TableCell style={{ color: "#6B7280" }}>{u.email || "—"}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" style={{ background: `${planColors[u.plan]}15`, color: planColors[u.plan], border: `1px solid ${planColors[u.plan]}30` }}>
                              {u.plan.charAt(0).toUpperCase() + u.plan.slice(1)}
                            </Badge>
                          </TableCell>
                          <TableCell style={{ color: "#6B7280" }}>{u.plan_expiry_date ? format(new Date(u.plan_expiry_date), "MMM d, yyyy") : "—"}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" style={{
                              background: u.status === "active" ? "#16A34A15" : "#DC262615",
                              color: u.status === "active" ? "#16A34A" : "#DC2626",
                            }}>
                              {u.status.charAt(0).toUpperCase() + u.status.slice(1)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" onClick={() => handleManage(u)} style={{ background: "#2563EB", color: "#fff" }}>Manage</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "chat" && (
          <div className="grid md:grid-cols-[300px_1fr] gap-4 h-[calc(100vh-120px)]">
            {/* Conversation List */}
            <Card className="overflow-hidden" style={{ border: "1px solid #E5E7EB" }}>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm" style={{ color: "#111827" }}>Conversations</CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-y-auto max-h-[calc(100vh-200px)]">
                {loadingChats ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" style={{ color: "#2563EB" }} /></div>
                ) : conversations.length === 0 ? (
                  <p className="text-center text-sm py-8" style={{ color: "#9CA3AF" }}>No conversations yet</p>
                ) : conversations.map((conv) => (
                  <button
                    key={conv.user_id}
                    onClick={() => handleOpenConv(conv.user_id)}
                    className={`w-full text-left px-4 py-3 border-b transition-colors hover:bg-gray-50 ${activeConv === conv.user_id ? "bg-blue-50" : ""}`}
                    style={{ borderColor: "#E5E7EB" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium truncate" style={{ color: "#111827" }}>
                        {conv.profile?.name || conv.profile?.email || "Unknown"}
                      </span>
                      {conv.unread > 0 && (
                        <span className="text-xs font-bold text-white rounded-full w-5 h-5 flex items-center justify-center shrink-0" style={{ background: "#DC2626" }}>
                          {conv.unread}
                        </span>
                      )}
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: "#6B7280" }}>{conv.last_message}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: "#9CA3AF" }}>{new Date(conv.last_at).toLocaleString()}</p>
                  </button>
                ))}
              </CardContent>
            </Card>

            {/* Chat Area */}
            <Card className="flex flex-col overflow-hidden" style={{ border: "1px solid #E5E7EB" }}>
              {activeConv && activeConvData ? (
                <>
                  <CardHeader className="py-3 px-4 border-b" style={{ borderColor: "#E5E7EB" }}>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-sm" style={{ color: "#111827" }}>
                          {activeConvData.profile?.name || activeConvData.profile?.email}
                        </CardTitle>
                        <p className="text-xs" style={{ color: "#6B7280" }}>{activeConvData.profile?.email} · {activeConvData.profile?.plan}</p>
                      </div>
                      <Button size="sm" onClick={() => {
                        const user = users.find((u) => u.id === activeConv);
                        if (user) handleManage(user);
                      }} style={{ background: "#2563EB", color: "#fff" }}>
                        Manage Plan
                      </Button>
                    </div>
                  </CardHeader>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeConvData.messages
                      .sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                      .map((msg: any) => (
                        <div key={msg.id} className={`flex ${msg.sender_role === "admin" ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                            msg.sender_role === "admin"
                              ? "text-white rounded-br-md"
                              : "rounded-bl-md"
                          }`} style={{
                            background: msg.sender_role === "admin" ? "#2563EB" : "#F3F4F6",
                            color: msg.sender_role === "admin" ? "#fff" : "#111827",
                          }}>
                            {msg.message}
                            <div className="text-[10px] mt-1" style={{ opacity: 0.6 }}>
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                        </div>
                      ))}
                    <div ref={chatBottomRef} />
                  </div>
                  <div className="border-t p-3" style={{ borderColor: "#E5E7EB" }}>
                    <form onSubmit={(e) => { e.preventDefault(); handleSendChat(); }} className="flex gap-2">
                      <Input placeholder="Reply..." value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} disabled={sendingChat} className="flex-1" />
                      <Button type="submit" disabled={sendingChat || !chatMessage.trim()} style={{ background: "#2563EB", color: "#fff" }}>
                        {sendingChat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </form>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center flex-1">
                  <p className="text-sm" style={{ color: "#9CA3AF" }}>Select a conversation</p>
                </div>
              )}
            </Card>
          </div>
        )}
      </main>

      {/* Manage Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle style={{ color: "#111827" }}>Manage Access</DialogTitle>
            <DialogDescription>{selectedUser?.name || selectedUser?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1.5 block" style={{ color: "#111827" }}>Select Plan</label>
              <Select value={plan} onValueChange={setPlan}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pro">Pro ($9)</SelectItem>
                  <SelectItem value="business">Business ($18)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block" style={{ color: "#111827" }}>Duration</label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="custom">Custom Date</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {duration === "custom" && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !customDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {customDate ? format(customDate, "PPP") : "Pick expiry date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customDate} onSelect={setCustomDate} disabled={(date) => date < new Date()} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" style={{ color: "#DC2626", borderColor: "#DC262630" }} onClick={handleDowngrade} disabled={saving}>
              Downgrade to Free
            </Button>
            <div className="flex gap-2 ml-auto">
              <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button>
              <Button onClick={handleGiveAccess} disabled={saving} style={{ background: "#16A34A", color: "#fff" }}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Give Access"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
