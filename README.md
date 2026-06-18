# Portfolio Copilot

Portfolio Copilot is an AI-style investing dashboard for analyzing a portfolio, stress testing market scenarios, and turning risk metrics into a plain-English strategy memo.

It is built to look good on a GitHub profile because it combines finance logic, visualization, and a polished product workflow instead of being only another static dashboard.

## What it does

- Editable holdings table for stocks, ETFs, crypto, and cash
- Portfolio value, P/L, daily return, beta, volatility, Sharpe estimate, and concentration score
- Allocation charts by asset class and sector
- Scenario stress tests such as AI reset, risk-on rally, rate shock, and crypto winter
- What-if monthly investing simulator using the portfolio's expected return and volatility
- Local copilot memo that explains the portfolio in plain English
- JSON export for saving the analysis

## Tech stack

- React
- TypeScript
- Vite
- Recharts
- Lucide icons
- Vitest

## Run locally

```bash
npm install
npm run dev
```

Build and test:

```bash
npm test
npm run build
```

## Deploy

The repository includes a GitHub Pages workflow. After Pages is enabled with GitHub Actions as the source, every push to `main` builds and publishes the dashboard.

## Project structure

```text
src/
  App.tsx                 Dashboard UI
  data/demoPortfolio.ts   Editable sample portfolio
  lib/finance.ts          Portfolio analytics engine
  lib/finance.test.ts     Unit tests for analytics
  styles.css              Responsive dashboard styling
```

## Notes

The default data is editable sample data. This project is for software and analytics demonstration only, not financial advice. A production version could connect to a market data provider, brokerage export, or an MCP server such as `finance-mcp`.
