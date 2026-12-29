"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginClientProps {
  nextPath: string;
  initialMode?: "login" | "signup" | "forgot";
  siteUrl?: string;
  supabaseConfigured: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

interface MembershipResult {
  merchantId: string;
  role: "owner" | "manager" | "staff";
  assignedLocationId: string | null;
}

async function activateMembershipRequest(): Promise<MembershipResult | null> {
  try {
    const res = await fetch("/api/auth/activate-membership", {
      method: "POST",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      membership?: MembershipResult | null;
    };
    return data.membership ?? null;
  } catch {
    return null;
  }
}

function resolvePostLoginDestination(
  membership: MembershipResult | null,
  nextPath: string
): string {
  if (nextPath && nextPath !== "/dashboard") {
    return nextPath;
  }
  if (membership?.role === "staff") {
    return "/scan";
  }
  return nextPath || "/dashboard";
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
  const [mode, setMode] = useState<
    "login" | "signup" | "forgot" | "invite_setup"
  >(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteDestination, setInviteDestination] = useState<string>(
    nextPath || "/dashboard"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseConfigured && (!supabaseUrl || !supabasePublishableKey)) {
      return;
    }

    let active = true;
    const hash =
      typeof window !== "undefined" ? window.location.hash.toLowerCase() : "";
    const isInviteHash =
      hash.includes("type=invite") ||
      (hash.includes("access_token=") && !hash.includes("type=recovery"));

    if (!isInviteHash) return;

    const supabase = createClient(supabaseUrl, supabasePublishableKey);

    async function handleInviteSession(userEmail?: string) {
      const membership = await activateMembershipRequest();
      if (!active) return;
      setInviteDestination(resolvePostLoginDestination(membership, nextPath));
      if (userEmail) setEmail(userEmail);
      setMode("invite_setup");
      setNoticeMsg(
        "Your team invite is now active! Set a password below for future logins, or continue straight to your dashboard."
      );
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active && data?.session) {
          void handleInviteSession(data.session.user?.email ?? undefined);
        }
      })
      .catch(() => {});

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || !session) return;
      if (event === "SIGNED_IN") {
        void handleInviteSession(session.user?.email ?? undefined);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [nextPath, supabaseConfigured, supabaseUrl, supabasePublishableKey]);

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

      if (mode === "invite_setup") {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
        const { error: updateErr } = await supabase.auth.updateUser({
          password,
        });
        if (updateErr) throw updateErr;

        const membership = await activateMembershipRequest();
        const dest = resolvePostLoginDestination(membership, nextPath);
        router.push(dest);
        router.refresh();
        return;
      }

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

      const membership = await activateMembershipRequest();
      if (!membership) {
        await maybeLaunchSavedDraft();
      }
      router.push(resolvePostLoginDestination(membership, nextPath));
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
    <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
      <div className="text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F766E] text-sm font-extrabold text-white">
          {mode === "forgot" ? (
            <Mail className="h-5 w-5" />
          ) : mode === "invite_setup" ? (
            <KeyRound className="h-5 w-5" />
          ) : (
            "NV"
          )}
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
          {mode === "invite_setup"
            ? "Accept team invite"
            : mode === "forgot"
            ? "Reset your password"
            : mode === "login"
            ? "Welcome back"
            : "Create NextVisit account"}
        </h1>
        <p className="mt-1.5 text-sm text-[#4B5563]">
          {mode === "invite_setup"
            ? "Set a password for future sign-ins or continue straight to your branch."
            : mode === "forgot"
            ? "Enter your account email and we'll send you a reset link."
            : mode === "login"
            ? "Sign in to manage your NextVisit loyalty card and staff scanner."
            : "Digital loyalty cards in two minutes."}
        </p>
      </div>

      {mode !== "forgot" && mode !== "invite_setup" && (
        <div className="mt-6 grid grid-cols-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setNoticeMsg(null);
            }}
            className={`rounded-full py-2 transition-all ${
              mode === "login"
                ? "bg-[#0F766E] text-white shadow-xs"
                : "text-[#4B5563] hover:text-[#111827]"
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
                ? "bg-[#0F766E] text-white shadow-xs"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            Sign up
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="mt-4 rounded-2xl border border-[#059669]/20 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#059669]">
          {noticeMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode !== "invite_setup" && (
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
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
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] outline-none transition-all focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>
        )}

        {mode !== "forgot" && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
              >
                {mode === "invite_setup" ? "Create Password" : "Password"}
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className="text-xs font-bold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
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
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] outline-none transition-all focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-6 py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#115E59] disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait...
            </>
          ) : (
            <>
              {mode === "invite_setup"
                ? "Save password & continue"
                : mode === "forgot"
                ? "Send reset link"
                : mode === "login"
                ? "Sign in"
                : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>

        {mode === "invite_setup" && (
          <button
            type="button"
            onClick={() => {
              router.push(inviteDestination);
              router.refresh();
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2.5 text-xs font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            Skip for now &amp; continue
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}

        {mode === "forgot" && (
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setNoticeMsg(null);
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2.5 text-xs font-bold text-[#111827] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to log in
          </button>
        )}
      </form>

      <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-xs text-[#4B5563]">
        Want to design your card first?{" "}
        <Link href="/start" className="font-bold text-[#0F766E] underline hover:text-[#115E59]">
          Open card builder
        </Link>
      </div>
    </div>
  );
}
