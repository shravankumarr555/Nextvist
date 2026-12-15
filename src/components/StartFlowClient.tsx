"use client";

import { OnboardingWizard } from "./OnboardingWizard";

interface StartFlowClientProps {
  initialLoggedIn: boolean;
  initialEmail: string | null;
}

export function StartFlowClient({
  initialLoggedIn,
  initialEmail,
}: StartFlowClientProps) {
  return (
    <OnboardingWizard
      initialLoggedIn={initialLoggedIn}
      initialEmail={initialEmail}
    />
  );
}
