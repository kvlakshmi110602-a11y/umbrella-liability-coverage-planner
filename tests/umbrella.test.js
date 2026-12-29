"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const u = require("../lib/umbrella");

test("default exposure = net worth + 5 years of income", () => {
  const a = u.analyze({});
  assert.equal(a.exposureCents, 140_000_000); // $850k + 5 × $110k
  assert.equal(a.futureIncomeAtRiskCents, 55_000_000);
});

test("recommended umbrella rounds exposure up to whole millions", () => {
  assert.equal(u.analyze({}).recommendedUmbrellaCents, 200_000_000);
  assert.equal(u.analyze({ netWorthCents: 10_000_000, annualIncomeCents: 0 }).recommendedUmbrellaCents, 100_000_000);
  assert.equal(u.analyze({ netWorthCents: 200_000_000, annualIncomeCents: 0 }).recommendedUmbrellaCents, 200_000_000);
});

test("default gap is $1M and auto underlying is $150k short", () => {
  const a = u.analyze({});
  assert.equal(a.umbrellaGapCents, 100_000_000);
  assert.equal(a.autoShortfallCents, 15_000_000);
  assert.equal(a.homeShortfallCents, 0);
});

test("umbrella attaches above required underlying, leaving the gap to you", () => {
  const c = u.claimOutcome(50_000_000, 10_000_000, 100_000_000);
  assert.equal(c.underlyingPaysCents, 10_000_000);
  assert.equal(c.umbrellaPaysCents, 25_000_000);
  assert.equal(c.underlyingGapCents, 15_000_000);
  assert.equal(c.outOfPocketCents, 15_000_000);
});

test("$1.5M claim: $400k out of pocket now, $0 once fixed", () => {
  const a = u.analyze({});
  const row = a.claims.find((r) => r.current.claimCents === 150_000_000);
  assert.equal(row.current.outOfPocketCents, 40_000_000);
  assert.equal(row.current.underlyingGapCents, 15_000_000);
  assert.equal(row.current.aboveStackCents, 25_000_000);
  assert.equal(row.fixed.outOfPocketCents, 0);
  assert.equal(row.fixed.fullyCovered, true);
});

test("even fixed, a $3M claim exceeds a $2M umbrella", () => {
  const a = u.analyze({});
  const row = a.claims[a.claims.length - 1];
  assert.equal(row.current.outOfPocketCents, 190_000_000);
  assert.equal(row.fixed.outOfPocketCents, 75_000_000);
});

test("small claim under the auto limit never touches the umbrella", () => {
  const c = u.claimOutcome(5_000_000, 10_000_000, 100_000_000);
  assert.equal(c.underlyingPaysCents, 5_000_000);
  assert.equal(c.umbrellaPaysCents, 0);
  assert.equal(c.fullyCovered, true);
});

test("default premium is $225.42/yr with exact step reconciliation", () => {
  const a = u.analyze({});
  assert.equal(a.premium.annualPremiumCents, 22_542);
  assert.equal(a.premium.monthlyPremiumCents, 1_879);
  const sum = a.premium.steps.reduce((s, step) => s + step.deltaCents, 0);
  assert.equal(sum, a.premium.annualPremiumCents);
});

test("second million costs about $94/yr more in the sample model", () => {
  const a = u.analyze({});
  assert.equal(a.recommendedPremium.annualPremiumCents, 31_936);
  assert.equal(a.extraAnnualCostToFixCents, 9_394);
});

test("no umbrella means no premium and a huge out-of-pocket claim", () => {
  const s = u.sensitivity({});
  assert.equal(s.tiers[0].annualPremiumCents, 0);
  assert.equal(s.tiers[0].outOfPocketOn1500000ClaimCents, 140_000_000);
});

test("risk factors raise premium; bundle discount lowers it", () => {
  const base = u.analyze({ hasPool: false, hasDog: false, vehicles: 1, bundleDiscount: false });
  assert.equal(base.premium.annualPremiumCents, 18_000);
  const teen = u.analyze({ hasPool: false, hasDog: false, vehicles: 1, bundleDiscount: false, teenDriver: true });
  assert.equal(teen.premium.annualPremiumCents, 22_500);
  const bundled = u.analyze({ hasPool: false, hasDog: false, vehicles: 1, bundleDiscount: true });
  assert.equal(bundled.premium.annualPremiumCents, 16_200);
});

test("claims compound at +18% each", () => {
  const a = u.analyze({ hasPool: false, hasDog: false, vehicles: 1, bundleDiscount: false, claimsLast3Years: 2 });
  assert.equal(a.premium.annualPremiumCents, Math.round(Math.round(18_000 * 1.18) * 1.18));
});

test("default score is 63 (gaps); fixing every gap scores 100", () => {
  assert.equal(u.analyze({}).score, 63);
  assert.equal(u.analyze({}).band, "gaps");
  const fixed = u.analyze({ autoLiabilityLimitCents: 25_000_000, currentUmbrellaCents: 200_000_000 });
  assert.equal(fixed.score, 100);
  assert.equal(fixed.band, "well covered");
});

test("sensitivity tiers flag current and recommended", () => {
  const s = u.sensitivity({});
  assert.equal(s.tiers.find((t) => t.isCurrent).umbrellaCents, 100_000_000);
  assert.equal(s.tiers.find((t) => t.isRecommended).umbrellaCents, 200_000_000);
  // Raising the umbrella alone cannot close the underlying gap.
  assert.equal(s.tiers.find((t) => t.isRecommended).outOfPocketOn1500000ClaimCents, 15_000_000);
});

test("validation rejects bad input with field errors", () => {
  assert.throws(() => u.analyze({ netWorthCents: -1 }), (e) => !!e.errors.netWorthCents);
  assert.throws(() => u.analyze({ vehicles: 0 }), (e) => !!e.errors.vehicles);
  assert.throws(() => u.analyze({ hasPool: "yes" }), (e) => !!e.errors.hasPool);
  assert.throws(() => u.analyze({ futureIncomeYears: 99 }), (e) => !!e.errors.futureIncomeYears);
});

test("scenario store adds, lists and deletes", () => {
  const store = u.createStore();
  const saved = store.add("Default household", {});
  assert.equal(saved.score, 63);
  assert.equal(store.list().length, 1);
  assert.equal(store.remove(saved.id), true);
  assert.equal(store.remove(saved.id), false);
  assert.throws(() => store.add("", {}), (e) => !!e.errors.name);
});
