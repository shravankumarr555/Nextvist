"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginClientProps {
  nextPath: string;
  supabaseConfigured: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

export function LoginClient({
  nextPath,
  supabaseConfigured,
  supabaseUrl,
  supabasePublishableKey,
}: LoginClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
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
          setIsLoading(false);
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
    <div className="mx-auto w-full max-w-md rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xs sm:p-8">
      <div className="text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-bold text-white">
          NV
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-950">
          {mode === "login" ? "Welcome back" : "Create NextVisit account"}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          {mode === "login"
            ? "Sign in to manage your NextVisit loyalty card and staff scanner."
            : "Digital loyalty cards in two minutes."}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 rounded-full bg-zinc-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setErrorMsg(null);
            setNoticeMsg(null);
          }}
          className={`rounded-full py-2 transition-all ${
            mode === "login"
              ? "bg-white text-zinc-950 shadow-xs"
              : "text-zinc-500 hover:text-zinc-900"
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
              ? "bg-white text-zinc-950 shadow-xs"
              : "text-zinc-500 hover:text-zinc-900"
          }`}
        >
          Sign up
        </button>
      </div>

      {errorMsg && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {noticeMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="auth-email"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-600"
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
            className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none transition-all focus:border-zinc-950 focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-600"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none transition-all focus:border-zinc-950 focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait...
            </>
          ) : (
            <>
              {mode === "login" ? "Sign in" : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-zinc-100 pt-5 text-center text-xs text-zinc-500">
        Want to design your card first?{" "}
        <Link href="/start" className="font-semibold text-zinc-950 underline">
          Open card builder
        </Link>
      </div>
    </div>
  );
}
