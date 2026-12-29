"use strict";
/**
 * Umbrella Liability Coverage Planner — pure core logic.
 * Sample data and illustrative factors only. Not a quote, not insurance advice.
 * All money is integer cents. Premium steps are rounded once each and the
 * exact delta is recorded, so base + sum(deltas) === final premium.
 */
const MILLION_CENTS = 100_000_000;
const REQUIRED_AUTO_CENTS = 25_000_000; // $250,000 sample required underlying auto limit
const REQUIRED_HOME_CENTS = 30_000_000; // $300,000 sample required underlying home/renters limit
const BASE_FIRST_MILLION_CENTS = 18_000; // $180/yr sample
const BASE_EACH_ADDITIONAL_MILLION_CENTS = 7_500; // $75/yr sample
const CLAIM_SCENARIOS_CENTS = [50_000_000, 100_000_000, 150_000_000, 300_000_000];
const UMBRELLA_TIERS_CENTS = [0, 100_000_000, 200_000_000, 300_000_000, 500_000_000];

const DEFAULT_PLAN = Object.freeze({
  netWorthCents: 85_000_000, // $850,000
  annualIncomeCents: 11_000_000, // $110,000
  futureIncomeYears: 5,
  autoLiabilityLimitCents: 10_000_000, // $100,000 — below the required underlying
  homeLiabilityLimitCents: 30_000_000, // $300,000 — meets the required underlying
  currentUmbrellaCents: 100_000_000, // $1,000,000
  vehicles: 2,
  teenDriver: false,
  hasPool: true,
  hasDog: true,
  hasRentalProperty: false,
  hasBoat: false,
  claimsLast3Years: 0,
  bundleDiscount: true,
});

const RISK_FACTORS = [
  { key: "teenDriver", label: "Teen driver in household", pct: 25 },
  { key: "hasPool", label: "Swimming pool", pct: 15 },
  { key: "hasDog", label: "Dog in household", pct: 10 },
  { key: "hasRentalProperty", label: "Rental property", pct: 20 },
  { key: "hasBoat", label: "Boat / watercraft", pct: 15 },
];

function fail(errors) {
  const err = new Error("Validation failed");
  err.errors = errors;
  throw err;
}

function normalize(input = {}) {
  const plan = { ...DEFAULT_PLAN, ...(input || {}) };
  const errors = {};
  const money = (key, max) => {
    if (!Number.isInteger(plan[key]) || plan[key] < 0 || plan[key] > max)
      errors[key] = "must be an integer number of cents between 0 and " + max;
  };
  money("netWorthCents", 5_000_000_000);
  money("annualIncomeCents", 1_000_000_000);
  money("autoLiabilityLimitCents", 500_000_000);
  money("homeLiabilityLimitCents", 500_000_000);
  money("currentUmbrellaCents", 1_000_000_000);
  if (!Number.isInteger(plan.futureIncomeYears) || plan.futureIncomeYears < 0 || plan.futureIncomeYears > 20)
    errors.futureIncomeYears = "must be an integer between 0 and 20";
  if (!Number.isInteger(plan.vehicles) || plan.vehicles < 1 || plan.vehicles > 10)
    errors.vehicles = "must be an integer between 1 and 10";
  if (!Number.isInteger(plan.claimsLast3Years) || plan.claimsLast3Years < 0 || plan.claimsLast3Years > 10)
    errors.claimsLast3Years = "must be an integer between 0 and 10";
  for (const { key } of RISK_FACTORS)
    if (typeof plan[key] !== "boolean") errors[key] = "must be true or false";
  if (typeof plan.bundleDiscount !== "boolean") errors.bundleDiscount = "must be true or false";
  if (Object.keys(errors).length) fail(errors);
  return plan;
}

/** Exposure = what a judgment could reach: net worth + years of future income. */
function exposureCents(plan) {
  return plan.netWorthCents + plan.annualIncomeCents * plan.futureIncomeYears;
}

/** Recommended umbrella: exposure rounded UP to the next whole $1M, $1M–$10M. */
function recommendedUmbrellaCents(plan) {
  const rounded = Math.ceil(exposureCents(plan) / MILLION_CENTS) * MILLION_CENTS;
  return Math.min(10 * MILLION_CENTS, Math.max(MILLION_CENTS, rounded));
}

/**
 * How one liability claim is paid. The umbrella attaches ABOVE the required
 * underlying limit — if your auto limit is below that requirement, the layer
 * between your limit and the requirement is yours (the "underlying gap").
 */
function claimOutcome(claimCents, autoLimitCents, umbrellaCents) {
  const underlyingPaysCents = Math.min(claimCents, autoLimitCents);
  const umbrellaPaysCents = Math.min(
    Math.max(claimCents - REQUIRED_AUTO_CENTS, 0),
    umbrellaCents
  );
  const outOfPocketCents = claimCents - underlyingPaysCents - umbrellaPaysCents;
  const underlyingGapCents = Math.min(
    Math.max(Math.min(claimCents, REQUIRED_AUTO_CENTS) - autoLimitCents, 0),
    outOfPocketCents
  );
  return {
    claimCents,
    underlyingPaysCents,
    umbrellaPaysCents,
    outOfPocketCents,
    underlyingGapCents,
    aboveStackCents: outOfPocketCents - underlyingGapCents,
    fullyCovered: outOfPocketCents === 0,
  };
}

/** Explainable sample premium: sequential percentage steps, exact deltas. */
function premiumFor(plan, umbrellaCents) {
  if (umbrellaCents <= 0)
    return { annualPremiumCents: 0, monthlyPremiumCents: 0, steps: [], costPerThousandCents: 0 };
  const millions = umbrellaCents / MILLION_CENTS;
  const baseCents =
    BASE_FIRST_MILLION_CENTS +
    Math.max(millions - 1, 0) * BASE_EACH_ADDITIONAL_MILLION_CENTS;
  const steps = [
    {
      label: `Base — first $1M $${BASE_FIRST_MILLION_CENTS / 100}/yr` +
        (millions > 1 ? ` + $${BASE_EACH_ADDITIONAL_MILLION_CENTS / 100}/yr per extra $1M` : ""),
      deltaCents: baseCents,
      runningCents: baseCents,
    },
  ];
  let running = baseCents;
  const apply = (label, pct) => {
    const next = Math.round(running * (1 + pct / 100));
    steps.push({ label: `${label} (${pct > 0 ? "+" : ""}${pct}%)`, deltaCents: next - running, runningCents: next });
    running = next;
  };
  for (const factor of RISK_FACTORS) if (plan[factor.key]) apply(factor.label, factor.pct);
  if (plan.vehicles > 1) apply(`${plan.vehicles - 1} extra vehicle(s)`, 10 * (plan.vehicles - 1));
  for (let i = 0; i < plan.claimsLast3Years; i++) apply(`Claim in last 3 years (#${i + 1})`, 18);
  if (plan.bundleDiscount) apply("Bundle discount (auto + home + umbrella)", -10);
  return {
    annualPremiumCents: running,
    monthlyPremiumCents: Math.round(running / 12),
    steps,
    costPerThousandCents: Math.round((running / (umbrellaCents / 100_000)) * 100) / 100,
  };
}

function analyze(input = {}) {
  const plan = normalize(input);
  const exposure = exposureCents(plan);
  const recommended = recommendedUmbrellaCents(plan);
  const umbrellaGapCents = Math.max(recommended - plan.currentUmbrellaCents, 0);
  const autoShortfallCents = Math.max(REQUIRED_AUTO_CENTS - plan.autoLiabilityLimitCents, 0);
  const homeShortfallCents = Math.max(REQUIRED_HOME_CENTS - plan.homeLiabilityLimitCents, 0);
  const premium = premiumFor(plan, plan.currentUmbrellaCents);
  const recommendedPremium = premiumFor(plan, recommended);

  const claims = CLAIM_SCENARIOS_CENTS.map((claim) => ({
    current: claimOutcome(claim, plan.autoLiabilityLimitCents, plan.currentUmbrellaCents),
    fixed: claimOutcome(claim, Math.max(plan.autoLiabilityLimitCents, REQUIRED_AUTO_CENTS), recommended),
  }));

  // Weighted, explainable score (0–100). Fixing every gap scores 100.
  const affordabilityRatio =
    plan.annualIncomeCents > 0 ? premium.annualPremiumCents / plan.annualIncomeCents : 0;
  const components = [
    {
      key: "umbrella", label: "Umbrella limit vs recommended", max: 50,
      earned: Math.round(50 * Math.min(plan.currentUmbrellaCents / recommended, 1)),
    },
    {
      key: "auto", label: "Underlying auto limit vs required", max: 20,
      earned: Math.round(20 * Math.min(plan.autoLiabilityLimitCents / REQUIRED_AUTO_CENTS, 1)),
    },
    {
      key: "home", label: "Underlying home/renters limit vs required", max: 15,
      earned: Math.round(15 * Math.min(plan.homeLiabilityLimitCents / REQUIRED_HOME_CENTS, 1)),
    },
    {
      key: "affordability", label: "Premium affordability (≤1% of income = full marks)", max: 15,
      earned: affordabilityRatio <= 0.01 ? 15 : Math.max(0, Math.round(15 * (0.02 - affordabilityRatio) / 0.01)),
    },
  ];
  const score = components.reduce((sum, c) => sum + c.earned, 0);
  const band = score >= 90 ? "well covered" : score >= 70 ? "mostly covered" : score >= 45 ? "gaps" : "exposed";

  const actions = [];
  if (autoShortfallCents > 0)
    actions.push(`Raise underlying auto liability to the required $${REQUIRED_AUTO_CENTS / 100_000}k — until then the $${autoShortfallCents / 100_000}k layer under the umbrella is yours.`);
  if (homeShortfallCents > 0)
    actions.push(`Raise underlying home/renters liability to the required $${REQUIRED_HOME_CENTS / 100_000}k.`);
  if (umbrellaGapCents > 0)
    actions.push(`Raise the umbrella from $${plan.currentUmbrellaCents / MILLION_CENTS}M to $${recommended / MILLION_CENTS}M — about $${((recommendedPremium.annualPremiumCents - premium.annualPremiumCents) / 100).toFixed(0)}/yr more in the sample model.`);
  if (!actions.length) actions.push("Limits match the recommendation — re-check after a raise, a teen driver, a pool, a dog, or a rental property.");

  return {
    plan,
    exposureCents: exposure,
    futureIncomeAtRiskCents: plan.annualIncomeCents * plan.futureIncomeYears,
    recommendedUmbrellaCents: recommended,
    umbrellaGapCents,
    requiredAutoCents: REQUIRED_AUTO_CENTS,
    requiredHomeCents: REQUIRED_HOME_CENTS,
    autoShortfallCents,
    homeShortfallCents,
    premium,
    recommendedPremium,
    extraAnnualCostToFixCents: recommendedPremium.annualPremiumCents - premium.annualPremiumCents,
    claims,
    score,
    band,
    scoreComponents: components,
    actions,
    activeRiskFactors: RISK_FACTORS.filter((f) => plan[f.key]).map((f) => f.label),
  };
}

function sensitivity(input = {}) {
  const plan = normalize(input);
  const recommended = recommendedUmbrellaCents(plan);
  const tiers = UMBRELLA_TIERS_CENTS.map((tier) => {
    const premium = premiumFor(plan, tier);
    const claim = claimOutcome(150_000_000, plan.autoLiabilityLimitCents, tier);
    return {
      umbrellaCents: tier,
      annualPremiumCents: premium.annualPremiumCents,
      monthlyPremiumCents: premium.monthlyPremiumCents,
      gapVsRecommendedCents: Math.max(recommended - tier, 0),
      outOfPocketOn1500000ClaimCents: claim.outOfPocketCents,
      isCurrent: tier === plan.currentUmbrellaCents,
      isRecommended: tier === recommended,
    };
  });
  const riskToggles = RISK_FACTORS.map((factor) => {
    const toggled = { ...plan, [factor.key]: !plan[factor.key] };
    const delta =
      premiumFor(toggled, plan.currentUmbrellaCents).annualPremiumCents -
      premiumFor(plan, plan.currentUmbrellaCents).annualPremiumCents;
    return { key: factor.key, label: factor.label, currentlyOn: plan[factor.key], annualDeltaIfToggledCents: delta };
  });
  return { tiers, riskToggles, recommendedUmbrellaCents: recommended };
}

function createStore() {
  let nextId = 1;
  const scenarios = [];
  return {
    list: () => scenarios.slice(),
    add(name, planInput) {
      if (!name || typeof name !== "string" || !name.trim()) fail({ name: "is required" });
      const analysis = analyze(planInput || {});
      const scenario = {
        id: nextId++,
        name: name.trim(),
        plan: analysis.plan,
        score: analysis.score,
        recommendedUmbrellaCents: analysis.recommendedUmbrellaCents,
        annualPremiumCents: analysis.premium.annualPremiumCents,
      };
      scenarios.push(scenario);
      return scenario;
    },
    remove(id) {
      const index = scenarios.findIndex((s) => s.id === Number(id));
      if (index < 0) return false;
      scenarios.splice(index, 1);
      return true;
    },
  };
}

module.exports = {
  DEFAULT_PLAN,
  REQUIRED_AUTO_CENTS,
  REQUIRED_HOME_CENTS,
  RISK_FACTORS,
  normalize,
  exposureCents,
  recommendedUmbrellaCents,
  claimOutcome,
  premiumFor,
  analyze,
  sensitivity,
  createStore,
};
