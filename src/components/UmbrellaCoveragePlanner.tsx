import React, { useEffect, useState } from "react";
import type { UmbrellaAnalysis, UmbrellaPlan } from "../types";

const money = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");

const DEFAULTS: UmbrellaPlan = {
  netWorthCents: 85_000_000,
  annualIncomeCents: 11_000_000,
  futureIncomeYears: 5,
  autoLiabilityLimitCents: 10_000_000,
  homeLiabilityLimitCents: 30_000_000,
  currentUmbrellaCents: 100_000_000,
  vehicles: 2,
  teenDriver: false,
  hasPool: true,
  hasDog: true,
  hasRentalProperty: false,
  hasBoat: false,
  claimsLast3Years: 0,
  bundleDiscount: true,
};

/**
 * React + TypeScript mirror of public/index.html. All math lives in
 * lib/umbrella.js behind POST /api/analyze, so UI, API and tests agree.
 */
export function UmbrellaCoveragePlanner() {
  const [plan, setPlan] = useState<UmbrellaPlan>(DEFAULTS);
  const [analysis, setAnalysis] = useState<UmbrellaAnalysis | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(JSON.stringify(data.fields || data.error));
        setAnalysis(data.analysis as UmbrellaAnalysis);
        setError("");
      })
      .catch((err) => setError(String(err)));
  }, [plan]);

  const dollars = (label: string, key: keyof UmbrellaPlan) => (
    <label>
      {label} ($)
      <input
        type="number"
        min={0}
        value={Number(plan[key]) / 100}
        onChange={(e) => setPlan({ ...plan, [key]: Math.round(Number(e.target.value) * 100) })}
      />
    </label>
  );

  return (
    <main>
      <h1>Umbrella Liability Coverage Planner</h1>
      <p>Sample data only — not a quote and not insurance advice.</p>
      <form aria-label="Umbrella planner inputs">
        {dollars("Net worth", "netWorthCents")}
        {dollars("Annual income", "annualIncomeCents")}
        {dollars("Auto liability limit", "autoLiabilityLimitCents")}
        {dollars("Home / renters liability limit", "homeLiabilityLimitCents")}
        {dollars("Current umbrella limit", "currentUmbrellaCents")}
      </form>
      {error && <p role="alert">{error}</p>}
      {analysis && (
        <section aria-live="polite">
          <h2>
            Score {analysis.score}/100 — {analysis.band}
          </h2>
          <p>
            Exposure {money(analysis.exposureCents)} → recommended umbrella{" "}
            {money(analysis.recommendedUmbrellaCents)}
            {analysis.umbrellaGapCents > 0 && <> (gap {money(analysis.umbrellaGapCents)})</>}.
          </p>
          {analysis.autoShortfallCents > 0 && (
            <p role="alert">
              Auto limit is {money(analysis.autoShortfallCents)} below the required underlying —
              that layer is yours on a big claim.
            </p>
          )}
          <table>
            <thead>
              <tr><th>Claim</th><th>Auto pays</th><th>Umbrella pays</th><th>You pay now</th><th>You pay once fixed</th></tr>
            </thead>
            <tbody>
              {analysis.claims.map((row) => (
                <tr key={row.current.claimCents}>
                  <td>{money(row.current.claimCents)}</td>
                  <td>{money(row.current.underlyingPaysCents)}</td>
                  <td>{money(row.current.umbrellaPaysCents)}</td>
                  <td>{money(row.current.outOfPocketCents)}</td>
                  <td>{money(row.fixed.outOfPocketCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul>
            {analysis.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
