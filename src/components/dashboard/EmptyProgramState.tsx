import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export function EmptyProgramState({ userEmail }: { userEmail: string }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-[#6B587C]/55 bg-[#362F3D] p-8 text-center shadow-xl">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6B587C] text-[#F3BF4C]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#F8F7FA]">
        Create your first loyalty card
      </h1>
      <p className="mt-2 text-sm text-[#C5BCD0]">
        Signed in as {userEmail || "merchant"}. Launch your stamp card in two
        minutes to unlock your dashboard and counter QR code.
      </p>
      <Link
        href="/start"
        className="btn-3d-gold mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold"
      >
        Open Card Builder
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
