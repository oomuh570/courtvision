import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartColors } from "./chartTheme";

// Horizontal bar chart: each player's salary, a total bar, and a line marking the cap
function SalaryChart({ players, budget }) {
  const c = chartColors();
  const TICK = { fill: c.tick, fontSize: 12 };
  const TOOLTIP_STYLE = {
    backgroundColor: c.panel,
    border: `1px solid ${c.line}`,
    color: c.chalk,
  };

  const totalSalary = players.reduce((sum, p) => sum + p.salary, 0);

  // Biggest salaries first, with the lineup total as the last bar
  const data = [...players]
    .sort((a, b) => b.salary - a.salary)
    .map((p) => ({ name: p.name, salary: p.salary, isTotal: false }));
  data.push({ name: "Total", salary: totalSalary, isTotal: true });

  return (
    <div className="border border-line bg-panel p-6">
      <p className="mb-4 font-display text-lg uppercase tracking-[0.2em] text-muted">
        Salary vs. cap
      </p>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 20, right: 40, left: 10, bottom: 10 }}
          >
            <XAxis
              type="number"
              domain={[0, budget]}
              tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
              tick={TICK}
            />
            <YAxis type="category" dataKey="name" width={150} tick={TICK} />
            <Tooltip
              formatter={(value) => `$${value.toLocaleString()}`}
              contentStyle={TOOLTIP_STYLE}
            />
            <ReferenceLine
              x={budget}
              stroke={c.ember}
              strokeDasharray="4 4"
              label={{ value: "Cap", fill: c.ember, position: "top" }}
            />
            <Bar dataKey="salary">
              {data.map((row, idx) => (
                <Cell key={idx} fill={row.isTotal ? c.ember : c.player} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-sm text-muted">
        Cap: ${budget.toLocaleString()}. Light bars are players, the orange bar
        is the lineup total.
      </p>
    </div>
  );
}

export default SalaryChart;
