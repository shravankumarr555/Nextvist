"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CardTypeGallery } from "./CardTypeGallery";
import { CardCustomizer } from "./CardCustomizer";

interface StartFlowClientProps {
  initialLoggedIn: boolean;
  supabaseConfigured: boolean;
}

export function StartFlowClient({
  initialLoggedIn,
  supabaseConfigured,
}: StartFlowClientProps) {
  const [selectedType, setSelectedType] = useState<"gallery" | "stamps">(
    "gallery"
  );

  if (selectedType === "stamps") {
    return (
      <CardCustomizer
        initialLoggedIn={initialLoggedIn}
        supabaseConfigured={supabaseConfigured}
        onBack={() => setSelectedType("gallery")}
      />
    );
  }

  return (
    <div className="space-y-10">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="max-w-2xl"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-white/[0.04] px-3.5 py-1 text-xs font-semibold text-cyan-200 backdrop-blur-xl">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Step 1 of 2 · Choose a card style
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Pick the card that fits{" "}
          <span className="bg-gradient-to-r from-white via-cyan-200 to-indigo-400 bg-clip-text text-transparent">
            your business
          </span>
        </h1>
        <p className="mt-3 text-base text-slate-400">
          Start with our flagship Stamps Card today—customize your colors, logo,
          and reward in two minutes with live 3D wallet previews.
        </p>
      </motion.div>

      <CardTypeGallery onSelectStamps={() => setSelectedType("stamps")} />
    </div>
  );
}
