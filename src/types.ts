export interface UmbrellaPlan {
  netWorthCents: number;
  annualIncomeCents: number;
  futureIncomeYears: number;
  autoLiabilityLimitCents: number;
  homeLiabilityLimitCents: number;
  currentUmbrellaCents: number;
  vehicles: number;
  teenDriver: boolean;
  hasPool: boolean;
  hasDog: boolean;
  hasRentalProperty: boolean;
  hasBoat: boolean;
  claimsLast3Years: number;
  bundleDiscount: boolean;
}

export interface PremiumStep {
  label: string;
  deltaCents: number;
  runningCents: number;
}

export interface ClaimOutcome {
  claimCents: number;
  underlyingPaysCents: number;
  umbrellaPaysCents: number;
  outOfPocketCents: number;
  underlyingGapCents: number;
  aboveStackCents: number;
  fullyCovered: boolean;
}

export interface UmbrellaAnalysis {
  plan: UmbrellaPlan;
  exposureCents: number;
  futureIncomeAtRiskCents: number;
  recommendedUmbrellaCents: number;
  umbrellaGapCents: number;
  autoShortfallCents: number;
  homeShortfallCents: number;
  premium: { annualPremiumCents: number; monthlyPremiumCents: number; steps: PremiumStep[] };
  extraAnnualCostToFixCents: number;
  claims: { current: ClaimOutcome; fixed: ClaimOutcome }[];
  score: number;
  band: "well covered" | "mostly covered" | "gaps" | "exposed";
  actions: string[];
}
