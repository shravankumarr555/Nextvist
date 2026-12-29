export interface Merchant {
  id: string;
  shop_name: string;
  brand_color: string;
  logo_url: string | null;
  created_at: string;
}

export interface LoyaltyProgram {
  id: string;
  merchant_id: string;
  location_id?: string | null;
  stamps_required: number;
  reward_title: string;
  created_at: string;
}

export interface CustomerPass {
  id: string;
  program_id: string;
  location_id?: string | null;
  customer_name: string;
  customer_phone: string;
  date_of_birth?: string | null;
  last_birthday_push_year?: number | null;
  current_stamps: number;
  wallet_pass_id: string | null;
  created_at: string;
}

export interface ProgramWithMerchant extends LoyaltyProgram {
  merchants: Merchant;
}

export interface PassWithProgram extends CustomerPass {
  loyalty_programs: ProgramWithMerchant;
}

export interface CardDraft {
  shopName: string;
  brandColor: string;
  textColorMode: "auto" | "light" | "dark";
  logoUrl: string | null;
  stampsRequired: number;
  rewardTitle: string;
}

export interface WalletPassResult {
  walletPassId: string;
  serialNumber: string;
  appleWalletUrl: string;
  googleWalletUrl: string;
  googleSaveUrl: string;
  applePass: string | null;
  shareUrl: string;
  isMock: boolean;
  provider: string;
  updatedAt: string;
  synced?: boolean;
  syncStatus?: number;
  syncError?: string | null;
  googleWalletResponse?: {
    ok: boolean;
    status: number;
    body: string;
    endpoint?: string;
  } | null;
}
