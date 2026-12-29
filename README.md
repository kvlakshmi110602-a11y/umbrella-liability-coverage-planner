# Umbrella Liability Coverage Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer, United States) built around the layer most people never check: **an umbrella policy only starts paying above the *required* underlying limit — if your auto limit is below that requirement, the layer in between is yours.**

> Sample data and illustrative factors only. This is not a quote from any insurer and not insurance advice. No real customer or company data is used.

## What it does

Enter net worth, income, your auto/home liability limits, current umbrella limit, vehicles, and risk factors (teen driver, pool, dog, rental property, boat). The app computes:

- **Exposure & recommended umbrella** — exposure = net worth + 5 years of future income (a judgment can reach future wages, not just today's assets). Default: $850,000 + $550,000 = **$1.4M exposure → $2M recommended** (rounded up to whole millions), against a current $1M umbrella: a **$1M gap**.
- **Required underlying limits** — sample requirements: $250,000 auto / $300,000 home. The default $100,000 auto limit is **$150,000 short**, and that shortfall is a self-insured layer under the umbrella.
- **Who pays on a big claim** — $500k / $1M / $1.5M / $3M claims split three ways (auto pays / umbrella pays / you pay), now vs once fixed. Default $1.5M claim: auto $100k + umbrella $1M + **you $400k** ($150k underlying gap + $250k above the stack); fixed, you pay **$0**. Even fixed, a $3M claim leaves $750k above a $2M umbrella.
- **Explainable sample premium** — $180/yr for the first $1M, $75/yr per extra $1M, then pool (+15%), dog (+10%), extra vehicles (+10% each), teen driver (+25%), rental (+20%), boat (+15%), claims (+18% each, compounding) and bundle (−10%) applied step by step. Base + every step delta = final premium, exactly, in integer cents. Default: **$225/yr ($19/mo)**; the second million costs about **$94/yr more**.
- **Coverage score (0–100)** with weighted, explainable components (umbrella adequacy 50, underlying auto 20, underlying home 15, affordability 15). Default: **63, gaps** — fixing every gap scores 100.
- **What-if tables** — umbrella tiers $0/$1M/$2M/$3M/$5M priced with the gap and out-of-pocket on a $1.5M claim (raising the umbrella alone still leaves the $150k underlying gap), plus each risk factor's premium delta if toggled.

## Tech stack

React.js · TypeScript · JavaScript (ES6+) · Node.js REST APIs · HTML5 · CSS3 · WCAG accessibility (labels, `role="alert"`, `aria-live` results, visible focus) · Jest-style testing approach with Node's built-in test runner · Git/GitHub

## Architecture

One pure core, `lib/umbrella.js`, holds validation, exposure/recommendation math, the claim payout split, the premium step engine, the score, and sensitivity — shared by the REST API and the tests so UI, API, and tests can never disagree. `server/server.js` is a zero-dependency Node.js REST API, `public/index.html` is the accessible demo page, and `src/` mirrors it in React + TypeScript. Saved scenarios live in an in-memory store (reset on restart).

```mermaid
flowchart LR
    UI["Planner UI<br/>React + TypeScript"] --> API["POST /api/analyze<br/>Node.js REST API"]
    API --> CORE["lib/umbrella.js<br/>exposure · claim splits · premium steps"]
    CORE --> SENS["Sensitivity<br/>umbrella tiers · risk toggles"]
    SENS --> VAL["Validation<br/>400 + field errors"]
    VAL --> STORE["Saved scenarios<br/>in-memory via REST"]
```

![Architecture diagram](docs/architecture.svg)

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Accessible demo page |
| GET | `/api/defaults` | Default sample plan |
| POST | `/api/analyze` | `{ analysis, sensitivity }` for a plan (400 + field errors on invalid input) |
| GET | `/api/scenarios` | List saved scenarios |
| POST | `/api/scenarios` | Save a scenario (`{ name, plan }`) |
| DELETE | `/api/scenarios/:id` | Delete a saved scenario |

## Run it

```bash
npm start   # http://localhost:3035 (PORT env var overrides)
npm test    # 16 tests, Node's built-in runner, no install needed
```

Open http://localhost:3035 to use the clickable demo interface. Try it: `POST /api/analyze` with `{}` for the default; set `autoLiabilityLimitCents` to `25000000` and watch the $150k underlying gap disappear from every claim; then set `currentUmbrellaCents` to `200000000` and watch the $1.5M claim go fully covered for about $94/yr more.

## Key ideas

- **Exposure is assets plus future income.** Net worth alone understates what a judgment can reach.
- **The umbrella attaches above the required underlying, not yours.** A $100k auto limit under a $250k requirement leaves a $150k layer that is silently self-insured.
- **Raising the umbrella alone doesn't fix the gap layer.** The planner proves it: at $2M/$3M/$5M the $1.5M claim still leaves $150k out of pocket until the auto limit is raised.
- **Extra millions are cheap.** The second $1M costs about $94/yr in the sample model — less than half the first.
- **Integer cents everywhere**, each premium step rounded once with the exact delta recorded, so the breakdown always reconciles.

## Contact

Venkata Lakshmi Kothapalli — vlakshmik1106@gmail.com — https://venkata-lakshmi-kothapalli.netlify.app/
