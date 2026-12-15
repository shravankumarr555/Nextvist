import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export function EmptyProgramState({ userEmail }: { userEmail: string }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-950 text-white">
        <Sparkles className="h-5 w-5" />
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-950">
        Create your first loyalty card
      </h1>
      <p className="mt-2 text-sm text-zinc-600">
        Signed in as {userEmail || "merchant"}. Launch your stamp card in two
        minutes to unlock your dashboard and counter QR code.
      </p>
      <Link
        href="/start"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
      >
        Open Card Builder
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
