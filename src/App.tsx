import {
  BarChart3,
  BrainCircuit,
  Calculator,
  CircleDollarSign,
  Download,
  LineChart,
  Plus,
  RefreshCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { demoPortfolio } from "./data/demoPortfolio";
import {
  analyzePortfolio,
  applyScenario,
  buildDcaProjection,
  formatMoney,
  formatPercent,
  scenarios,
  type AssetClass,
  type Holding,
} from "./lib/finance";

const assetClasses: AssetClass[] = ["Equity", "ETF", "Crypto", "Cash"];
const chartColors = ["#2563eb", "#16a34a", "#f59e0b", "#ef4444", "#7c3aed", "#0891b2"];
const tooltipMoney = (value: unknown) => formatMoney(Number(value ?? 0));

export default function App() {
  const [holdings, setHoldings] = useState<Holding[]>(demoPortfolio);
  const [selectedScenario, setSelectedScenario] = useState(scenarios[0].id);
  const [monthly, setMonthly] = useState(650);
  const [years, setYears] = useState(5);

  const analysis = useMemo(() => analyzePortfolio(holdings), [holdings]);
  const scenario = scenarios.find((item) => item.id === selectedScenario) ?? scenarios[0];
  const scenarioResult = useMemo(() => applyScenario(analysis, scenario), [analysis, scenario]);
  const dcaPoints = useMemo(
    () => buildDcaProjection(monthly, years, analysis.expectedReturn, analysis.annualVolatility),
    [monthly, years, analysis.expectedReturn, analysis.annualVolatility],
  );

  const growthLine = useMemo(() => {
    const base = Math.max(1, analysis.totalCost);
    return Array.from({ length: 18 }, (_, index) => {
      const progress = index / 17;
      const shaped = base + analysis.totalPnl * progress + Math.sin(index * 0.9) * analysis.totalValue * 0.018;
      return {
        name: `M${index + 1}`,
        value: Math.max(base * 0.82, shaped),
      };
    });
  }, [analysis.totalCost, analysis.totalPnl, analysis.totalValue]);

  function updateHolding(id: string, patch: Partial<Holding>) {
    setHoldings((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addHolding() {
    const id = crypto.randomUUID();
    setHoldings((current) => [
      ...current,
      {
        id,
        ticker: "NEW",
        name: "New holding",
        assetClass: "Equity",
        sector: "Technology",
        quantity: 1,
        price: 100,
        costBasis: 90,
        dayChangePct: 0,
        expectedReturn: 0.08,
        volatility: 0.22,
        beta: 1,
      },
    ]);
  }

  function removeHolding(id: string) {
    setHoldings((current) => current.filter((item) => item.id !== id));
  }

  function resetDemo() {
    setHoldings(demoPortfolio);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ holdings, analysis }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "portfolio-copilot-analysis.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const lastDcaPoint = dcaPoints[dcaPoints.length - 1];

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Portfolio Copilot</p>
          <h1>AI-style portfolio strategy workbench</h1>
        </div>
        <div className="topbar-actions">
          <button className="button secondary" onClick={resetDemo}>
            <RefreshCcw size={18} />
            Reset
          </button>
          <button className="button primary" onClick={exportJson}>
            <Download size={18} />
            Export
          </button>
        </div>
      </header>

      <section className="metric-grid" aria-label="Portfolio metrics">
        <Metric icon={<CircleDollarSign />} label="Portfolio value" value={formatMoney(analysis.totalValue)} detail={`${formatPercent(analysis.totalPnlPct)} total P/L`} />
        <Metric icon={<LineChart />} label="Today" value={formatMoney(analysis.dayPnl)} detail={formatPercent(analysis.dayReturnPct)} tone={analysis.dayPnl >= 0 ? "good" : "bad"} />
        <Metric icon={<ShieldAlert />} label="Risk score" value={`${analysis.riskScore}/100`} detail={`${formatPercent(analysis.annualVolatility)} est. vol`} />
        <Metric icon={<Calculator />} label="Expected return" value={formatPercent(analysis.expectedReturn)} detail={`Sharpe ${analysis.sharpe.toFixed(2)}`} />
      </section>

      <section className="dashboard-grid">
        <section className="panel holdings-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Holdings</p>
              <h2>Editable portfolio</h2>
            </div>
            <button className="icon-button" onClick={addHolding} aria-label="Add holding" title="Add holding">
              <Plus size={18} />
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Class</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Cost</th>
                  <th>Weight</th>
                  <th>P/L</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {analysis.rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input value={row.ticker} onChange={(event) => updateHolding(row.id, { ticker: event.target.value.toUpperCase() })} aria-label={`${row.ticker} ticker`} />
                    </td>
                    <td>
                      <select value={row.assetClass} onChange={(event) => updateHolding(row.id, { assetClass: event.target.value as AssetClass })} aria-label={`${row.ticker} asset class`}>
                        {assetClasses.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <NumberInput value={row.quantity} onChange={(value) => updateHolding(row.id, { quantity: value })} label={`${row.ticker} quantity`} />
                    </td>
                    <td>
                      <NumberInput value={row.price} onChange={(value) => updateHolding(row.id, { price: value })} label={`${row.ticker} price`} />
                    </td>
                    <td>
                      <NumberInput value={row.costBasis} onChange={(value) => updateHolding(row.id, { costBasis: value })} label={`${row.ticker} cost basis`} />
                    </td>
                    <td>{formatPercent(row.weight)}</td>
                    <td className={row.pnl >= 0 ? "positive" : "negative"}>{formatMoney(row.pnl)}</td>
                    <td>
                      <button className="icon-button ghost" onClick={() => removeHolding(row.id)} aria-label={`Remove ${row.ticker}`} title="Remove holding">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel memo-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Copilot memo</p>
              <h2>Plain-English readout</h2>
            </div>
            <BrainCircuit size={24} className="panel-icon" />
          </div>
          <ol className="memo-list">
            {analysis.memo.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Allocation</p>
              <h2>Where the money sits</h2>
            </div>
            <BarChart3 size={24} className="panel-icon" />
          </div>
          <div className="chart-grid">
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie data={analysis.assetAllocation} dataKey="value" nameKey="name" outerRadius={88} innerRadius={48} paddingAngle={3}>
                    {analysis.assetAllocation.map((item, index) => (
                      <Cell key={item.name} fill={chartColors[index % chartColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={tooltipMoney} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="allocation-list">
              {analysis.assetAllocation.map((item, index) => (
                <div className="allocation-row" key={item.name}>
                  <span style={{ background: chartColors[index % chartColors.length] }} />
                  <strong>{item.name}</strong>
                  <em>{formatPercent(item.weight)}</em>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Performance sketch</p>
              <h2>Cost basis to now</h2>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={growthLine} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="growth" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#16a34a" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => `$${Math.round(Number(value) / 1000)}k`} tickLine={false} axisLine={false} width={42} />
              <Tooltip formatter={tooltipMoney} />
              <Area type="monotone" dataKey="value" stroke="#16a34a" strokeWidth={3} fill="url(#growth)" />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        <section className="panel scenario-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Stress test</p>
              <h2>{scenario.name}</h2>
            </div>
            <strong className={scenarioResult.impact >= 0 ? "scenario-impact positive" : "scenario-impact negative"}>{formatMoney(scenarioResult.impact)}</strong>
          </div>
          <p className="panel-copy">{scenario.description}</p>
          <div className="scenario-tabs">
            {scenarios.map((item) => (
              <button key={item.id} className={item.id === selectedScenario ? "tab active" : "tab"} onClick={() => setSelectedScenario(item.id)}>
                {item.name}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={scenarioResult.rows} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="ticker" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => `$${Math.round(Number(value))}`} tickLine={false} axisLine={false} width={54} />
              <Tooltip formatter={tooltipMoney} />
              <Bar dataKey="impact" radius={[6, 6, 0, 0]}>
                {scenarioResult.rows.map((item) => (
                  <Cell key={item.id} fill={item.impact >= 0 ? "#16a34a" : "#ef4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="panel dca-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">What-if</p>
              <h2>Monthly investing path</h2>
            </div>
            <strong>{lastDcaPoint ? formatMoney(lastDcaPoint.value) : "$0"}</strong>
          </div>
          <div className="slider-grid">
            <label>
              Monthly amount
              <input type="range" min="100" max="3000" step="50" value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} />
              <span>{formatMoney(monthly)}</span>
            </label>
            <label>
              Years
              <input type="range" min="1" max="15" step="1" value={years} onChange={(event) => setYears(Number(event.target.value))} />
              <span>{years} years</span>
            </label>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={dcaPoints} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="dcaValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="month" tickFormatter={(value) => `${Math.round(Number(value) / 12)}y`} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => `$${Math.round(Number(value) / 1000)}k`} tickLine={false} axisLine={false} width={42} />
              <Tooltip formatter={tooltipMoney} />
              <Area type="monotone" dataKey="invested" stroke="#94a3b8" strokeWidth={2} fill="transparent" />
              <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={3} fill="url(#dcaValue)" />
            </AreaChart>
          </ResponsiveContainer>
        </section>
      </section>
    </main>
  );
}

function Metric({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: "good" | "bad";
}) {
  return (
    <article className="metric-card">
      <div className="metric-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong className={tone === "good" ? "positive" : tone === "bad" ? "negative" : ""}>{value}</strong>
        <em>{detail}</em>
      </div>
    </article>
  );
}

function NumberInput({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  return (
    <input
      type="number"
      value={Number.isInteger(value) ? value : Number(value.toFixed(4))}
      onChange={(event) => onChange(Number(event.target.value))}
      aria-label={label}
      step="0.01"
    />
  );
}
