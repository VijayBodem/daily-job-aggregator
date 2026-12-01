export const DEFAULT_GREENHOUSE_TOKENS: readonly string[] = [
  "razorpay",
  "groww",
  "zepto",
  "swiggy",
  "postman",
  "browserstack",
  "phonepe",
  "stripe",
  "chargebee",
  "freshworks",
];

export const DEFAULT_LEVER_TOKENS: readonly string[] = [
  "cred",
  "meesho",
  "atlassian",
  "palantir",
  "spotify",
  "plaid",
];

export const DEFAULT_ASHBY_TOKENS: readonly string[] = [
  "postman",
  "linear",
  "vercel",
  "ramp",
  "retool",
  "supabase",
  "deel",
  "openai",
];

export const DEFAULT_SMARTRECRUITERS_TOKENS: readonly string[] = [
  "Freshworks",
  "Sprinklr",
  "Atlassian",
  "Visa",
  "PublicisSapient",
];

const COMPANY_DISPLAY_NAMES: Record<string, string> = {
  razorpay: "Razorpay",
  postman: "Postman",
  browserstack: "BrowserStack",
  groww: "Groww",
  zepto: "Zepto",
  swiggy: "Swiggy",
  phonepe: "PhonePe",
  atlassian: "Atlassian",
  stripe: "Stripe",
  freshworks: "Freshworks",
  chargebee: "Chargebee",
  sprinklr: "Sprinklr",
  cred: "CRED",
  meesho: "Meesho",
  plaid: "Plaid",
  palantir: "Palantir",
  spotify: "Spotify",
  netflix: "Netflix",
  linear: "Linear",
  vercel: "Vercel",
  ramp: "Ramp",
  retool: "Retool",
  supabase: "Supabase",
  deel: "Deel",
  openai: "OpenAI",
  visa: "Visa",
  publicissapient: "Publicis Sapient",
};

export function parseBoardTokens(
  envValue: string | undefined,
  fallback: readonly string[]
): string[] {
  if (!envValue?.trim()) {
    return [...fallback];
  }
  return envValue
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
}

export function getGreenhouseTokens(override?: string[]): string[] {
  if (override && override.length > 0) return override;
  return parseBoardTokens(
    process.env.GREENHOUSE_BOARD_TOKENS,
    DEFAULT_GREENHOUSE_TOKENS
  );
}

export function getLeverTokens(override?: string[]): string[] {
  if (override && override.length > 0) return override;
  return parseBoardTokens(process.env.LEVER_BOARD_TOKENS, DEFAULT_LEVER_TOKENS);
}

export function getAshbyTokens(override?: string[]): string[] {
  if (override && override.length > 0) return override;
  return parseBoardTokens(process.env.ASHBY_BOARD_TOKENS, DEFAULT_ASHBY_TOKENS);
}

export function getSmartRecruitersTokens(override?: string[]): string[] {
  if (override && override.length > 0) return override;
  return parseBoardTokens(
    process.env.SMARTRECRUITERS_BOARD_TOKENS,
    DEFAULT_SMARTRECRUITERS_TOKENS
  );
}

export function formatCompanyFromToken(token: string): string {
  const key = token.trim().toLowerCase();
  if (COMPANY_DISPLAY_NAMES[key]) {
    return COMPANY_DISPLAY_NAMES[key];
  }
  return token
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
