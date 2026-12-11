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

// Horizontal bar chart: each player's salary, a total bar, and a line marking the cap
function SalaryChart({ players, budget }) {
  const totalSalary = players.reduce((sum, p) => sum + p.salary, 0);

  // Biggest salaries first, with the lineup total as the last bar
  const data = [...players]
    .sort((a, b) => b.salary - a.salary)
    .map((p) => ({ name: p.name, salary: p.salary, isTotal: false }));
  data.push({ name: "Total", salary: totalSalary, isTotal: true });

  return (
    <div className="bg-slate-50 rounded-lg p-4 mb-6 dark:bg-slate-800">
      <p className="text-xs uppercase tracking-wide text-slate-500 mb-3 dark:text-slate-400">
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
              tick={{ fill: "#94a3b8", fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={{ fill: "#94a3b8", fontSize: 12 }}
            />
            <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
            <ReferenceLine
              x={budget}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{ value: "Cap", fill: "#ef4444", position: "top" }}
            />
            <Bar dataKey="salary" radius={[0, 4, 4, 0]}>
              {data.map((row, idx) => (
                <Cell key={idx} fill={row.isTotal ? "#2563eb" : "#10b981"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
        Cap: ${budget.toLocaleString()}. Green bars are players, blue is the
        lineup total.
      </p>
    </div>
  );
}

export default SalaryChart;
