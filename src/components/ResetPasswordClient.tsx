"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ResetPasswordClientProps {
  supabaseConfigured: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  initialError?: string | null;
  initialHasSession?: boolean | null;
  initialIsInvite?: boolean;
  initialUserEmail?: string | null;
}

export function ResetPasswordClient({
  supabaseConfigured,
  supabaseUrl,
  supabasePublishableKey,
  initialError,
  initialHasSession = null,
  initialIsInvite = false,
  initialUserEmail = null,
}: ResetPasswordClientProps) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const isMissingConfig =
    !supabaseConfigured && (!supabaseUrl || !supabasePublishableKey);
  const [hasSession, setHasSession] = useState<boolean | null>(() => {
    if (isMissingConfig) return false;
    return initialHasSession;
  });
  const [isInvite, setIsInvite] = useState<boolean>(initialIsInvite);
  const [userEmail, setUserEmail] = useState<string | null>(initialUserEmail);
  const [isLoading, setIsLoading] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialError === "expired"
      ? "This password link is invalid or has expired. Request a new one from the login page or ask your shop owner to re-send the invite."
      : initialError === "config"
      ? "Supabase credentials are missing."
      : null
  );

  useEffect(() => {
    if (isMissingConfig) return;

    let active = true;
    const supabase = createClient(supabaseUrl, supabasePublishableKey);

    async function initSessionFromUrl() {
      const rawHash =
        typeof window !== "undefined"
          ? window.location.hash.replace(/^#/, "")
          : "";
      const hashParams = new URLSearchParams(rawHash);
      const searchParams =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : new URLSearchParams();

      const hashType = hashParams.get("type");
      const queryType = searchParams.get("type");
      if (hashType === "invite" || queryType === "invite") {
        setIsInvite(true);
      }

      const hashErrDesc = hashParams.get("error_description");
      const hashErr = hashParams.get("error");
      if (hashErrDesc || hashErr) {
        if (active) {
          setErrorMsg(hashErrDesc || hashErr);
          setHasSession(false);
        }
        return;
      }

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      const { data: currentData } = await supabase.auth.getSession();
      if (!active) return;

      if (currentData?.session) {
        setHasSession(true);
        if (currentData.session.user?.email) {
          setUserEmail(currentData.session.user.email);
        }
        if (accessToken && typeof window !== "undefined") {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        }
        return;
      }

      // Implicit invite/recovery tokens in URL hash (#access_token=...&refresh_token=...&type=invite)
      if (accessToken && refreshToken) {
        const { data: setData, error: setErr } = await supabase.auth.setSession(
          {
            access_token: accessToken,
            refresh_token: refreshToken,
          }
        );
        if (!active) return;

        if (setErr) {
          setErrorMsg(setErr.message);
          setHasSession(false);
        } else if (setData?.session) {
          setHasSession(true);
          if (setData.session.user?.email) {
            setUserEmail(setData.session.user.email);
          }
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              window.location.pathname + window.location.search
            );
          }
        } else {
          setHasSession(false);
        }
        return;
      }

      setHasSession(Boolean(initialHasSession));
    }

    initSessionFromUrl().catch(() => {
      if (active) setHasSession(Boolean(initialHasSession));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || session) {
        setHasSession(true);
        if (session?.user?.email) {
          setUserEmail(session.user.email);
        }
        setErrorMsg(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [
    initialHasSession,
    isMissingConfig,
    supabaseUrl,
    supabasePublishableKey,
  ]);

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter both fields.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient(supabaseUrl, supabasePublishableKey);
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw error;
      }

      // Activate invited store_members row (sets status = 'active' and user_id)
      try {
        await fetch("/api/auth/activate-membership", { method: "POST" });
      } catch {
        // Fallback: /dashboard SSR also calls resolveUserMerchantMembership
      }

      setIsDone(true);
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1200);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not save your password. Request a new link."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
      <div className="text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F766E] text-white">
          <KeyRound className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
          {isInvite ? "Create Your Password" : "Set a new password"}
        </h1>
        <p className="mt-1.5 text-sm text-[#4B5563]">
          {isInvite
            ? "Finish accepting your NextVisit team invite by choosing a password (at least 8 characters)."
            : "Choose a strong password (at least 8 characters) for your NextVisit account."}
        </p>
        {userEmail && (
          <p className="mt-2 inline-block rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-3 py-1 text-xs font-semibold text-[#111827]">
            {userEmail}
          </p>
        )}
      </div>

      {errorMsg && (
        <div className="mt-5 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      {isDone ? (
        <div className="mt-6 rounded-2xl border border-[#059669]/20 bg-emerald-50 p-5 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#059669]" />
          <p className="mt-2 text-sm font-bold text-[#111827]">
            {isInvite
              ? "Password created & team access activated!"
              : "Password updated successfully!"}
          </p>
          <p className="mt-1 text-xs text-[#059669]">
            Redirecting you to your dashboard…
          </p>
        </div>
      ) : hasSession === false && !initialError ? (
        <div className="mt-6 space-y-4 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5 text-center">
          <p className="text-sm font-semibold text-[#111827]">
            {isInvite
              ? "Open your team invite link from email first"
              : "Open the reset link from your email first"}
          </p>
          <p className="text-xs leading-relaxed text-[#4B5563]">
            {isInvite
              ? "Click the invite link sent to your email to create your password, or sign in if you already have a NextVisit account."
              : "To reset your password, click the recovery link sent to your email or request a fresh reset link on the login screen."}
          </p>
          <Link
            href={isInvite ? "/login" : "/login?mode=forgot"}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59]"
          >
            {isInvite ? "Go to sign in" : "Request password reset link"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleUpdatePassword} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
            >
              New password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] outline-none transition-all focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
            >
              Confirm password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] outline-none transition-all focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || hasSession === null}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-6 py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#115E59] disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving password...
              </>
            ) : (
              <>
                {isInvite ? "Create Password & Continue" : "Save new password"}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4B5563] hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to log in
        </Link>
      </div>
    </div>
  );
}
