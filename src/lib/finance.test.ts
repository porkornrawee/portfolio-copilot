import { describe, expect, it } from "vitest";
import { analyzePortfolio, applyScenario, buildDcaProjection, scenarios, type Holding } from "./finance";

const holdings: Holding[] = [
  {
    id: "aapl",
    ticker: "AAPL",
    name: "Apple",
    assetClass: "Equity",
    sector: "Technology",
    quantity: 10,
    price: 200,
    costBasis: 150,
    dayChangePct: 0.01,
    expectedReturn: 0.09,
    volatility: 0.24,
    beta: 1.1,
  },
  {
    id: "cash",
    ticker: "USD",
    name: "Cash",
    assetClass: "Cash",
    sector: "Cash",
    quantity: 1000,
    price: 1,
    costBasis: 1,
    dayChangePct: 0,
    expectedReturn: 0.04,
    volatility: 0.01,
    beta: 0,
  },
];

describe("portfolio analytics", () => {
  it("calculates value, pnl, and allocation", () => {
    const analysis = analyzePortfolio(holdings);

    expect(analysis.totalValue).toBe(3000);
    expect(analysis.totalPnl).toBe(500);
    expect(analysis.rows[0].weight).toBeCloseTo(2 / 3);
    expect(analysis.assetAllocation.length).toBe(2);
  });

  it("applies scenario shocks to every holding", () => {
    const analysis = analyzePortfolio(holdings);
    const result = applyScenario(analysis, scenarios[0]);

    expect(result.rows).toHaveLength(2);
    expect(result.totalAfter).toBeLessThan(result.totalBefore);
  });

  it("builds deterministic dca points", () => {
    const points = buildDcaProjection(500, 2, 0.08, 0.18);

    expect(points).toHaveLength(24);
    expect(points[23].invested).toBe(12000);
    expect(points[23].value).toBeGreaterThan(0);
  });
});
