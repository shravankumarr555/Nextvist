"use client";

import { OnboardingWizard } from "./OnboardingWizard";

interface StartFlowClientProps {
  initialLoggedIn: boolean;
  initialEmail: string | null;
  initialMerchant?: {
    shopName: string;
    brandColor: string;
    logoUrl: string | null;
    category: string;
  } | null;
  existingCardsCount?: number;
  isNewCardMode?: boolean;
}

export function StartFlowClient({
  initialLoggedIn,
  initialEmail,
  initialMerchant = null,
  existingCardsCount = 0,
  isNewCardMode = false,
}: StartFlowClientProps) {
  return (
    <OnboardingWizard
      initialLoggedIn={initialLoggedIn}
      initialEmail={initialEmail}
      initialMerchant={initialMerchant}
      existingCardsCount={existingCardsCount}
      isNewCardMode={isNewCardMode}
    />
  );
}
