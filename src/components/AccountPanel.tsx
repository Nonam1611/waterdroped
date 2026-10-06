import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LogOut, Save, User, Download } from "lucide-react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { sanitizeParams, type WaterParams } from "@/lib/water-params";

type Props = {
  params: WaterParams;
  bgUrl: string | null;
  onLoad: (p: WaterParams | null, bg: string | null) => void;
  onStatus: (s: string) => void;
};

export function AccountPanel({ params, bgUrl, onLoad, onStatus }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
      .then(({ data }) => setName(data?.display_name ?? ""));
  }, [user]);

  if (!user) {
    return (
      <div className="water-account">
        <Button variant="waterIcon" size="icon" asChild><Link to="/auth" aria-label="Đăng nhập" title="Đăng nhập"><User size={17} strokeWidth={1.8} /></Link></Button>
      </div>
    );
  }

  const save = async () => {
    const { error } = await supabase.from("profiles").update({
      display_name: name.trim() || null,
      favorite_params: params as never,
      favorite_bg: bgUrl && !bgUrl.startsWith("blob:") ? bgUrl : null,
      updated_at: new Date().toISOString(),
    }).eq("id", user.id);
    onStatus(error ? "Không lưu được." : "Đã lưu vào tài khoản");
  };

  const load = async () => {
    const { data } = await supabase.from("profiles").select("favorite_params, favorite_bg").eq("id", user.id).maybeSingle();
    if (!data?.favorite_params && !data?.favorite_bg) { onStatus("Chưa có thiết lập đã lưu"); return; }
    onLoad(data.favorite_params ? sanitizeParams(data.favorite_params as Record<string, unknown>) : null, data.favorite_bg);
    onStatus("Đã tải thiết lập yêu thích");
  };

  return (
    <div className="water-account">
      <Button variant="waterIcon" size="icon" onClick={() => setOpen((v) => !v)} aria-label="Tài khoản" title="Tài khoản" aria-expanded={open}>
        <span className="water-avatar">{(name || user.email || "?").slice(0, 1).toUpperCase()}</span>
      </Button>
      {open && (
        <div className="water-bg-menu">
          <span className="water-tools-label">TÀI KHOẢN · {user.email}</span>
          <div className="water-ai"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên hiển thị" aria-label="Tên hiển thị" /></div>
          <div className="water-bg-row">
            <Button variant="water" onClick={save}><Save size={16} /><span>Lưu thiết lập</span></Button>
            <Button variant="water" onClick={load}><Download size={16} /><span>Tải lại</span></Button>
          </div>
          <Button variant="water" onClick={async () => { await supabase.auth.signOut(); setOpen(false); onStatus("Đã đăng xuất"); }}><LogOut size={16} /><span>Đăng xuất</span></Button>
        </div>
      )}
    </div>
  );
}
