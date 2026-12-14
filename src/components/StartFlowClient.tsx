"use client";

import { OnboardingWizard } from "./OnboardingWizard";

interface StartFlowClientProps {
  initialLoggedIn: boolean;
  initialEmail: string | null;
  supabaseConfigured: boolean;
}

export function StartFlowClient({
  initialLoggedIn,
  initialEmail,
  supabaseConfigured,
}: StartFlowClientProps) {
  return (
    <OnboardingWizard
      initialLoggedIn={initialLoggedIn}
      initialEmail={initialEmail}
      supabaseConfigured={supabaseConfigured}
    />
  );
}
