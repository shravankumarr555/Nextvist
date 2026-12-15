export type CategoryId =
  | "coffee"
  | "barber"
  | "hair_salon"
  | "beauty_parlour"
  | "nails"
  | "clothing"
  | "hotels"
  | "florist"
  | "car_wash"
  | "other";

export type StampIconKey =
  | "coffee"
  | "scissors"
  | "sparkles"
  | "shirt"
  | "building"
  | "flower"
  | "car"
  | "star";

export interface CategoryPreset {
  id: CategoryId;
  label: string;
  defaultShopName: string;
  brandColor: string;
  accentColor: string;
  icon: StampIconKey;
  rewardPresets: [string, string, string];
  walkByReminder: string;
  shortHint: string;
}

export const CATEGORY_PRESETS: CategoryPreset[] = [
  {
    id: "coffee",
    label: "Coffee shop",
    defaultShopName: "Third Wave Brew",
    brandColor: "#14532D",
    accentColor: "#A3E635",
    icon: "coffee",
    rewardPresets: [
      "A free flat white",
      "A free pastry",
      "50% off any drink",
    ],
    walkByReminder: "Need a fresh flat white? We are right here.",
    shortHint: "Lime & forest",
  },
  {
    id: "barber",
    label: "Barber",
    defaultShopName: "Crown & Blade",
    brandColor: "#0F172A",
    accentColor: "#F59E0B",
    icon: "scissors",
    rewardPresets: [
      "A free haircut",
      "A free beard trim",
      "20% off your next cut",
    ],
    walkByReminder: "Time for a sharp fade? Walk right in.",
    shortHint: "Navy & gold",
  },
  {
    id: "hair_salon",
    label: "Hair salon",
    defaultShopName: "Atelier Studio",
    brandColor: "#4A044E",
    accentColor: "#F472B6",
    icon: "scissors",
    rewardPresets: [
      "A free blow-dry",
      "A free treatment",
      "20% off a colour",
    ],
    walkByReminder: "Time for fresh hair? We are right here.",
    shortHint: "Plum & pink",
  },
  {
    id: "beauty_parlour",
    label: "Beauty parlours",
    defaultShopName: "Glow & Grace",
    brandColor: "#581C87",
    accentColor: "#F9A8D4",
    icon: "sparkles",
    rewardPresets: [
      "A free facial glow",
      "A free threading & clean-up",
      "25% off any spa package",
    ],
    walkByReminder: "Time for a quick glow-up? Walk right in.",
    shortHint: "Violet & rose",
  },
  {
    id: "nails",
    label: "Nails",
    defaultShopName: "Velvet Polish",
    brandColor: "#881337",
    accentColor: "#FDA4AF",
    icon: "sparkles",
    rewardPresets: [
      "A free gel manicure",
      "Free nail art upgrade",
      "25% off a spa pedicure",
    ],
    walkByReminder: "Ready for fresh nails? Pop in today.",
    shortHint: "Rose & blush",
  },
  {
    id: "clothing",
    label: "Clothing",
    defaultShopName: "Thread & Co.",
    brandColor: "#1E293B",
    accentColor: "#38BDF8",
    icon: "shirt",
    rewardPresets: [
      "15% off your next outfit",
      "₹500 off any purchase",
      "A free tote or accessory",
    ],
    walkByReminder: "New arrivals just landed — step inside.",
    shortHint: "Slate & sky",
  },
  {
    id: "hotels",
    label: "Hotels",
    defaultShopName: "The Palms Stay",
    brandColor: "#0C4A6E",
    accentColor: "#FCD34D",
    icon: "building",
    rewardPresets: [
      "A complimentary night stay",
      "Free room upgrade",
      "Complimentary breakfast for 2",
    ],
    walkByReminder: "Planning your next stay? Your loyalty perks await.",
    shortHint: "Ocean & gold",
  },
  {
    id: "florist",
    label: "Florist",
    defaultShopName: "Petal & Stem",
    brandColor: "#064E3B",
    accentColor: "#6EE7B7",
    icon: "flower",
    rewardPresets: [
      "A free seasonal bouquet",
      "A free wrapped posy",
      "20% off any arrangement",
    ],
    walkByReminder: "Brighten your table today — fresh stems inside.",
    shortHint: "Emerald & mint",
  },
  {
    id: "car_wash",
    label: "Car wash",
    defaultShopName: "JetShine Wash",
    brandColor: "#1E3A8A",
    accentColor: "#38BDF8",
    icon: "car",
    rewardPresets: [
      "A free exterior wash",
      "Free interior detail",
      "50% off ceramic wax",
    ],
    walkByReminder: "Car looking dusty? Pull in for a quick shine.",
    shortHint: "Cobalt & cyan",
  },
  {
    id: "other",
    label: "Something else",
    defaultShopName: "NextVisit Shop",
    brandColor: "#18181B",
    accentColor: "#818CF8",
    icon: "star",
    rewardPresets: [
      "A free item",
      "20% off your visit",
      "A VIP bonus gift",
    ],
    walkByReminder: "Passing by? Pop in and collect your next stamp.",
    shortHint: "Obsidian & indigo",
  },
];

export const ONBOARDING_GOALS = [
  "Bring customers back more often",
  "Get them to spend more each visit",
  "Sell visit packs upfront",
  "Reward my best customers",
  "Get new customers through their friends",
  "Fill my quiet days",
] as const;

export const INDIAN_LOCALITY_SUGGESTIONS = [
  "100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038",
  "80 Feet Road, Koramangala 4th Block, Bengaluru, Karnataka 560034",
  "Church Street, Shanthala Nagar, Ashok Nagar, Bengaluru 560001",
  "Hill Road, Bandra West, Mumbai, Maharashtra 400050",
  "Linking Road, Khar West, Mumbai, Maharashtra 400052",
  "Khan Market, Rabindra Nagar, New Delhi 110003",
  "Hauz Khas Village, Deer Park, New Delhi 110016",
  "Road No. 36, Jubilee Hills, Hyderabad, Telangana 500033",
  "Lane 7, Koregaon Park, Pune, Maharashtra 411001",
  "Khader Nawaz Khan Road, Nungambakkam, Chennai, Tamil Nadu 600006",
  "Park Street, Taltala, Kolkata, West Bengal 700016",
  "C.G. Road, Navrangpura, Ahmedabad, Gujarat 380009",
] as const;

export function getShopInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "NV";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function getStampSliderHelper(count: number): string {
  if (count <= 5) {
    return "A short card. Good when people come every few weeks.";
  }
  if (count <= 8) {
    return "The sweet spot for regular visits and steady repeat traffic.";
  }
  return "A longer card. Best for daily visits and higher-value rewards.";
}
