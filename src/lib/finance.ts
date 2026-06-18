export type AssetClass = "Equity" | "ETF" | "Crypto" | "Cash";

export type Holding = {
  id: string;
  ticker: string;
  name: string;
  assetClass: AssetClass;
  sector: string;
  quantity: number;
  price: number;
  costBasis: number;
  dayChangePct: number;
  expectedReturn: number;
  volatility: number;
  beta: number;
};

export type HoldingAnalysis = Holding & {
  value: number;
  cost: number;
  pnl: number;
  pnlPct: number;
  weight: number;
  dayPnl: number;
};

export type AllocationPoint = {
  name: string;
  value: number;
  weight: number;
};

export type PortfolioAnalysis = {
  rows: HoldingAnalysis[];
  totalValue: number;
  totalCost: number;
  totalPnl: number;
  totalPnlPct: number;
  dayPnl: number;
  dayReturnPct: number;
  expectedReturn: number;
  annualVolatility: number;
  beta: number;
  sharpe: number;
  concentration: number;
  riskScore: number;
  largestPosition: HoldingAnalysis | null;
  assetAllocation: AllocationPoint[];
  sectorAllocation: AllocationPoint[];
  memo: string[];
};

export type Scenario = {
  id: string;
  name: string;
  description: string;
  tickerShock?: Record<string, number>;
  sectorShock?: Record<string, number>;
  classShock?: Partial<Record<AssetClass, number>>;
  defaultShock: number;
};

export type ScenarioResult = {
  totalBefore: number;
  totalAfter: number;
  impact: number;
  impactPct: number;
  rows: Array<HoldingAnalysis & { shock: number; afterValue: number; impact: number }>;
};

export type DcaPoint = {
  month: number;
  invested: number;
  value: number;
};

const riskFreeRate = 0.04;

export const scenarios: Scenario[] = [
  {
    id: "ai-reset",
    name: "AI reset",
    description: "High growth tech sells off while defensive assets hold up.",
    tickerShock: { NVDA: -0.18, MSFT: -0.07, AAPL: -0.05 },
    sectorShock: { Technology: -0.08 },
    classShock: { Crypto: -0.12, ETF: -0.04, Cash: 0 },
    defaultShock: -0.03,
  },
  {
    id: "risk-on",
    name: "Risk-on rally",
    description: "Liquidity improves and investors rotate into growth and crypto.",
    tickerShock: { NVDA: 0.16, BTC: 0.22, "BTC-USD": 0.22 },
    sectorShock: { Technology: 0.08 },
    classShock: { ETF: 0.05, Equity: 0.06, Crypto: 0.18, Cash: 0 },
    defaultShock: 0.04,
  },
  {
    id: "rate-shock",
    name: "Rate shock",
    description: "Yields jump, long-duration assets compress, cash becomes useful.",
    tickerShock: { SPY: -0.06, QQQ: -0.09 },
    sectorShock: { Technology: -0.1, Financials: 0.03 },
    classShock: { Crypto: -0.14, ETF: -0.06, Cash: 0.002 },
    defaultShock: -0.04,
  },
  {
    id: "crypto-winter",
    name: "Crypto winter",
    description: "Digital assets fall sharply but traditional equities stay mostly intact.",
    classShock: { Crypto: -0.35, ETF: -0.02, Equity: -0.03, Cash: 0 },
    defaultShock: -0.02,
  },
];

export function analyzePortfolio(holdings: Holding[]): PortfolioAnalysis {
  const rowsWithoutWeights = holdings.map((holding) => {
    const value = safeNumber(holding.quantity * holding.price);
    const cost = safeNumber(holding.quantity * holding.costBasis);
    const pnl = value - cost;
    return {
      ...holding,
      value,
      cost,
      pnl,
      pnlPct: cost > 0 ? pnl / cost : 0,
      weight: 0,
      dayPnl: value * holding.dayChangePct,
    };
  });

  const totalValue = rowsWithoutWeights.reduce((sum, item) => sum + item.value, 0);
  const totalCost = rowsWithoutWeights.reduce((sum, item) => sum + item.cost, 0);
  const rows = rowsWithoutWeights.map((row) => ({
    ...row,
    weight: totalValue > 0 ? row.value / totalValue : 0,
  }));

  const totalPnl = totalValue - totalCost;
  const dayPnl = rows.reduce((sum, item) => sum + item.dayPnl, 0);
  const expectedReturn = weightedAverage(rows, (item) => item.expectedReturn);
  const annualVolatility = portfolioVolatility(rows);
  const beta = weightedAverage(rows, (item) => item.beta);
  const concentration = rows.reduce((sum, item) => sum + item.weight * item.weight, 0);
  const sharpe = annualVolatility > 0 ? (expectedReturn - riskFreeRate) / annualVolatility : 0;
  const largestPosition = [...rows].sort((a, b) => b.weight - a.weight)[0] ?? null;
  const riskScore = Math.round(clamp(annualVolatility * 175 + concentration * 55 + Math.max(0, beta - 1) * 18, 0, 100));

  return {
    rows,
    totalValue,
    totalCost,
    totalPnl,
    totalPnlPct: totalCost > 0 ? totalPnl / totalCost : 0,
    dayPnl,
    dayReturnPct: totalValue > 0 ? dayPnl / totalValue : 0,
    expectedReturn,
    annualVolatility,
    beta,
    sharpe,
    concentration,
    riskScore,
    largestPosition,
    assetAllocation: groupAllocation(rows, (item) => item.assetClass),
    sectorAllocation: groupAllocation(rows, (item) => item.sector),
    memo: buildMemo(rows, {
      expectedReturn,
      annualVolatility,
      beta,
      concentration,
      riskScore,
      largestPosition,
      totalValue,
    }),
  };
}

export function applyScenario(analysis: PortfolioAnalysis, scenario: Scenario): ScenarioResult {
  const rows = analysis.rows.map((row) => {
    const shock = resolveShock(row, scenario);
    const afterValue = row.value * (1 + shock);
    return {
      ...row,
      shock,
      afterValue,
      impact: afterValue - row.value,
    };
  });
  const totalAfter = rows.reduce((sum, item) => sum + item.afterValue, 0);
  const impact = totalAfter - analysis.totalValue;

  return {
    totalBefore: analysis.totalValue,
    totalAfter,
    impact,
    impactPct: analysis.totalValue > 0 ? impact / analysis.totalValue : 0,
    rows,
  };
}

export function buildDcaProjection(monthly: number, years: number, annualReturn: number, annualVolatility: number): DcaPoint[] {
  const months = Math.max(1, Math.round(years * 12));
  const monthlyReturn = Math.pow(1 + annualReturn, 1 / 12) - 1;
  const monthlyVol = annualVolatility / Math.sqrt(12);
  let value = 0;
  const points: DcaPoint[] = [];

  for (let month = 1; month <= months; month += 1) {
    const wave = Math.sin(month * 1.7) * 0.45 + Math.cos(month * 0.43) * 0.35;
    const shapedReturn = monthlyReturn + monthlyVol * wave * 0.25;
    value = (value + monthly) * (1 + shapedReturn);
    points.push({
      month,
      invested: monthly * month,
      value: Math.max(0, value),
    });
  }

  return points;
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function resolveShock(row: HoldingAnalysis, scenario: Scenario): number {
  const direct = scenario.tickerShock?.[row.ticker.toUpperCase()];
  if (direct !== undefined) {
    return direct;
  }
  const sector = scenario.sectorShock?.[row.sector];
  if (sector !== undefined) {
    return sector;
  }
  const assetClass = scenario.classShock?.[row.assetClass];
  if (assetClass !== undefined) {
    return assetClass;
  }
  return scenario.defaultShock;
}

function weightedAverage(rows: HoldingAnalysis[], picker: (item: HoldingAnalysis) => number): number {
  return rows.reduce((sum, item) => sum + item.weight * picker(item), 0);
}

function portfolioVolatility(rows: HoldingAnalysis[]): number {
  let variance = 0;
  for (const left of rows) {
    for (const right of rows) {
      variance += left.weight * right.weight * left.volatility * right.volatility * correlation(left, right);
    }
  }
  return Math.sqrt(Math.max(0, variance));
}

function correlation(left: HoldingAnalysis, right: HoldingAnalysis): number {
  if (left.id === right.id) {
    return 1;
  }
  if (left.assetClass === "Cash" || right.assetClass === "Cash") {
    return 0.05;
  }
  if (left.assetClass === "Crypto" || right.assetClass === "Crypto") {
    return left.assetClass === right.assetClass ? 0.7 : 0.3;
  }
  if (left.sector === right.sector) {
    return 0.65;
  }
  if (left.assetClass === right.assetClass) {
    return 0.48;
  }
  return 0.38;
}

function groupAllocation(rows: HoldingAnalysis[], picker: (item: HoldingAnalysis) => string): AllocationPoint[] {
  const grouped = new Map<string, number>();
  for (const row of rows) {
    grouped.set(picker(row), (grouped.get(picker(row)) ?? 0) + row.value);
  }
  const total = rows.reduce((sum, item) => sum + item.value, 0);
  return [...grouped.entries()]
    .map(([name, value]) => ({
      name,
      value,
      weight: total > 0 ? value / total : 0,
    }))
    .sort((a, b) => b.value - a.value);
}

function buildMemo(
  rows: HoldingAnalysis[],
  stats: Pick<PortfolioAnalysis, "expectedReturn" | "annualVolatility" | "beta" | "concentration" | "riskScore" | "largestPosition" | "totalValue">,
): string[] {
  if (rows.length === 0 || stats.totalValue <= 0) {
    return ["Add holdings to generate a portfolio memo."];
  }

  const top = stats.largestPosition;
  const growthWeight = rows
    .filter((item) => ["Technology", "Crypto", "Communication"].includes(item.sector) || item.assetClass === "Crypto")
    .reduce((sum, item) => sum + item.weight, 0);
  const cashWeight = rows.filter((item) => item.assetClass === "Cash").reduce((sum, item) => sum + item.weight, 0);
  const lines: string[] = [];

  if (top && top.weight > 0.35) {
    lines.push(`${top.ticker} dominates the portfolio at ${formatPercent(top.weight)}. One position is driving most of the outcome.`);
  } else if (top) {
    lines.push(`Largest position is ${top.ticker} at ${formatPercent(top.weight)}, so concentration is visible but not extreme.`);
  }

  if (growthWeight > 0.55) {
    lines.push(`Growth exposure is high at ${formatPercent(growthWeight)}. Upside is strong, but selloffs can hit fast.`);
  } else {
    lines.push(`Growth exposure is balanced at ${formatPercent(growthWeight)}, leaving room for defensive or income assets.`);
  }

  if (cashWeight < 0.05) {
    lines.push("Cash buffer is thin. A forced sale during drawdowns would be the main practical risk.");
  } else {
    lines.push(`Cash buffer is ${formatPercent(cashWeight)}, which helps scenario resilience.`);
  }

  lines.push(`Expected annual return is ${formatPercent(stats.expectedReturn)} with estimated volatility of ${formatPercent(stats.annualVolatility)} and beta ${stats.beta.toFixed(2)}.`);
  lines.push(`Risk score is ${stats.riskScore}/100. Use the scenario panel before adding more exposure.`);

  return lines;
}

function safeNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
