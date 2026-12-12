import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { isMobileTauri } from "@/lib/desktop-bridge";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Đăng nhập — Stillwater" },
      { name: "description", content: "Đăng nhập hoặc tạo tài khoản Stillwater để lưu mặt nước và hình nền yêu thích." },
      { property: "og:title", content: "Đăng nhập — Stillwater" },
      { property: "og:description", content: "Đăng nhập hoặc tạo tài khoản Stillwater." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const mobileNative = isMobileTauri();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/", replace: true }); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s) navigate({ to: "/", replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message === "Invalid login credentials" ? "Sai email hoặc mật khẩu." : error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: name } } });
      setMsg(error ? error.message : "Đã gửi email xác nhận — hãy mở hộp thư để kích hoạt tài khoản.");
    }
    setBusy(false);
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setMsg("Không đăng nhập được bằng Google.");
  };

  return (
    <main className="water-auth">
      <form className="water-auth-card" onSubmit={submit}>
        <Link to="/" className="water-tools-label">← STILLWATER</Link>
        <h1>{mode === "in" ? "Đăng nhập" : "Tạo tài khoản"}</h1>
        {mode === "up" && <input placeholder="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} aria-label="Tên hiển thị" />}
        <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
        <input type="password" required minLength={6} placeholder="Mật khẩu" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Mật khẩu" />
        <Button type="submit" variant="water" disabled={busy}>{mode === "in" ? "Đăng nhập" : "Đăng ký"}</Button>
        {!mobileNative && (
          <Button type="button" variant="water" onClick={google}>Tiếp tục với Google</Button>
        )}
        {msg && <p className="water-ai-status">{msg}</p>}
        <button type="button" className="water-auth-switch" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>
          {mode === "in" ? "Chưa có tài khoản? Đăng ký" : "Đã có tài khoản? Đăng nhập"}
        </button>
      </form>
    </main>
  );
}
