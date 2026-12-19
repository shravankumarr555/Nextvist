"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginClientProps {
  nextPath: string;
  initialMode?: "login" | "signup" | "forgot";
  siteUrl?: string;
  supabaseConfigured: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

export function LoginClient({
  nextPath,
  initialMode = "login",
  siteUrl = "https://nextvisit.co.in",
  supabaseConfigured,
  supabaseUrl,
  supabasePublishableKey,
}: LoginClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  async function maybeLaunchSavedDraft() {
    try {
      const raw =
        localStorage.getItem("nextvisit_card_draft") ??
        localStorage.getItem("fourthvisit_card_draft");
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        shopName?: string;
        brandColor?: string;
        stampsRequired?: number;
        rewardTitle?: string;
      };
      const formData = new FormData();
      formData.append("shopName", draft.shopName || "My Shop");
      formData.append("brandColor", draft.brandColor || "#18181B");
      formData.append("stampsRequired", String(draft.stampsRequired || 8));
      formData.append("rewardTitle", draft.rewardTitle || "Free Coffee");

      const res = await fetch("/api/merchants/launch", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        localStorage.removeItem("nextvisit_card_draft");
        localStorage.removeItem("fourthvisit_card_draft");
      }
    } catch {
      // Ignore draft sync failures
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!supabaseConfigured && (!supabaseUrl || !supabasePublishableKey)) {
      setErrorMsg(
        "Supabase credentials are missing. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
      );
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient(supabaseUrl, supabasePublishableKey);

      if (mode === "forgot") {
        const cleanEmail = email.trim();
        if (!cleanEmail) {
          throw new Error("Please enter your account email address.");
        }

        const origin =
          typeof window !== "undefined" && window.location.origin
            ? window.location.origin
            : siteUrl;
        const redirectTo = `${origin.replace(/\/+$/, "")}/auth/callback?next=/reset-password`;

        const { error } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          { redirectTo }
        );
        if (error) throw error;

        setNoticeMsg(
          `Password reset link sent to ${cleanEmail}. Check your inbox (and spam folder), then click the link to set a new password.`
        );
        return;
      }

      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          needsConfirmation?: boolean;
        };
        if (!res.ok) throw new Error(data.error || "Sign up failed.");
        if (data.needsConfirmation) {
          setNoticeMsg(
            "Confirmation email sent! Verify your inbox, then log in here."
          );
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }

      await maybeLaunchSavedDraft();
      router.push(nextPath || "/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 shadow-xs sm:p-8">
      <div className="text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1C1917] text-sm font-extrabold text-[#A3E635]">
          {mode === "forgot" ? <Mail className="h-5 w-5" /> : "NV"}
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#18181B]">
          {mode === "forgot"
            ? "Reset your password"
            : mode === "login"
            ? "Welcome back"
            : "Create NextVisit account"}
        </h1>
        <p className="mt-1.5 text-sm text-[#52525B]">
          {mode === "forgot"
            ? "Enter your account email and we'll send you a reset link."
            : mode === "login"
            ? "Sign in to manage your NextVisit loyalty card and staff scanner."
            : "Digital loyalty cards in two minutes."}
        </p>
      </div>

      {mode !== "forgot" && (
        <div className="mt-6 grid grid-cols-2 rounded-full border border-black/10 bg-[#EFECE6] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setNoticeMsg(null);
            }}
            className={`rounded-full py-2 transition-all ${
              mode === "login"
                ? "bg-[#1C1917] text-[#F4F2ED] shadow-xs"
                : "text-[#52525B] hover:text-[#18181B]"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
              setNoticeMsg(null);
            }}
            className={`rounded-full py-2 transition-all ${
              mode === "signup"
                ? "bg-[#1C1917] text-[#F4F2ED] shadow-xs"
                : "text-[#52525B] hover:text-[#18181B]"
            }`}
          >
            Sign up
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {noticeMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="auth-email"
            className="block text-xs font-bold uppercase tracking-wider text-[#52525B]"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@coffeeshop.com"
            className="mt-1.5 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm text-[#18181B] outline-none transition-all focus:border-[#1C1917]"
          />
        </div>

        {mode !== "forgot" && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold uppercase tracking-wider text-[#52525B]"
              >
                Password
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className="text-xs font-bold text-[#18181B] underline underline-offset-4 hover:text-[#52525B]"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm text-[#18181B] outline-none transition-all focus:border-[#1C1917]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-black/15 bg-[#A3E635] px-6 py-3.5 text-sm font-extrabold text-[#141413] shadow-xs transition-colors hover:bg-[#bef264] disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait...
            </>
          ) : (
            <>
              {mode === "forgot"
                ? "Send reset link"
                : mode === "login"
                ? "Sign in"
                : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>

        {mode === "forgot" && (
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setNoticeMsg(null);
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-black/10 bg-[#EFECE6] px-4 py-2.5 text-xs font-bold text-[#18181B] hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to log in
          </button>
        )}
      </form>

      <div className="mt-6 border-t border-black/10 pt-5 text-center text-xs text-[#52525B]">
        Want to design your card first?{" "}
        <Link href="/start" className="font-bold text-[#18181B] underline">
          Open card builder
        </Link>
      </div>
    </div>
  );
}
