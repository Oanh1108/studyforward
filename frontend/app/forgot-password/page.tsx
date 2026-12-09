"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { KeyRound, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const validateEmail = (val: string) => {
    if (!val.trim()) return "Vui lòng nhập địa chỉ email.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim()))
      return "Email không đúng định dạng.";
    return "";
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const err = validateEmail(email);
    if (err) {
      setEmailError(err);
      return;
    }
    setEmailError("");
    setStatus("submitting");

    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
        setErrorMsg(msg || "Đã xảy ra lỗi. Vui lòng thử lại.");
        setStatus("error");
        return;
      }

      setStatus("sent");
    } catch {
      setErrorMsg("Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.");
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <AuthShell
        icon={<MailCheck className="h-5 w-5" />}
        title="Kiểm tra email của bạn"
        subtitle={`Nếu địa chỉ ${email} tồn tại trong hệ thống, liên kết đặt lại mật khẩu (hiệu lực 1 giờ) đã được gửi.`}
        footerLink={
          <Link href="/login" className="font-bold text-[var(--brand-text)] hover:underline">
            ← Quay lại đăng nhập
          </Link>
        }
      >
        <p className="mb-4 text-xs text-[var(--text-muted)]">
          Không thấy email? Hãy kiểm tra thư mục Spam hoặc thử lại với email khác.
        </p>
        <button
          type="button"
          onClick={() => { setStatus("idle"); setEmail(""); }}
          className="w-full h-12 px-4 rounded-md border border-[var(--border)] text-[var(--text-secondary)] font-semibold text-[15px] hover:border-[var(--brand)] hover:text-[var(--brand-text)] hover:bg-[var(--brand-light)] transition-all cursor-pointer"
        >
          Thử lại với email khác
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={<KeyRound className="h-5 w-5" />}
      title="Quên mật khẩu?"
      subtitle="Nhập địa chỉ email đã đăng ký để nhận liên kết đặt lại mật khẩu."
      footerLink={
        <>
          Đã nhớ mật khẩu?{" "}
          <Link href="/login" className="font-bold text-[var(--brand-text)] hover:underline">
            Đăng nhập ngay →
          </Link>
        </>
      }
    >
      {status === "error" && (
        <div className="mb-3.5 p-3 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2 animate-fade-up" role="alert">
          <span>⚠️</span>
          <div>
            <strong className="font-bold">Gửi email thất bại:</strong> {errorMsg}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
            Địa chỉ Email
          </label>
          <input
            id="forgot-email"
            type="email"
            autoFocus
            autoComplete="email"
            placeholder="tenban@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError("");
              if (status === "error") setStatus("idle");
            }}
            disabled={status === "submitting"}
            className={`input w-full h-12 rounded-md text-[15px] ${emailError ? "border-rose-500 focus:border-rose-500" : ""}`}
          />
          {emailError && (
            <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
              <span>•</span> {emailError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={status === "submitting"}
          className="w-full h-12 px-4 rounded-md bg-[var(--brand)] hover:bg-[var(--brand-hover)] disabled:opacity-60 text-[var(--lp-on-brand)] font-bold text-[15px] shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
        >
          {status === "submitting" ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Đang gửi...</span>
            </>
          ) : (
            <span>Gửi liên kết đặt lại mật khẩu</span>
          )}
        </button>

        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)]/75 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          Liên kết khôi phục có hiệu lực trong <strong className="font-semibold text-[var(--text-primary)]">60 phút</strong>. Nếu chưa thấy thư trong Hộp thư đến, bạn nhớ kiểm tra thêm mục <strong className="font-semibold text-[var(--text-primary)]">Quảng cáo</strong> hoặc <strong className="font-semibold text-[var(--text-primary)]">Spam</strong>.
        </div>
      </form>
    </AuthShell>
  );
}
