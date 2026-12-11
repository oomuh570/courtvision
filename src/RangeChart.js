import {
  Bar,
  BarChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Shows floor, projected, and ceiling when you hover over a player's bar
function RangeTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 text-sm shadow dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <p className="font-semibold">{row.name}</p>
      <p>Floor: {row.floor.toFixed(1)}</p>
      <p>Projected: {row.projected.toFixed(1)}</p>
      <p>Ceiling: {row.ceiling.toFixed(1)}</p>
    </div>
  );
}

// Floor-to-ceiling bars for each player, with a dot at the projected points
function RangeChart({ players }) {
  const data = players
    .filter((p) => p.floor != null && p.ceiling != null)
    .map((p) => ({
      name: p.name,
      floor: p.floor,
      ceiling: p.ceiling,
      projected: p.predicted_pts ?? p.projectedPoints,
      span: p.ceiling - p.floor,
    }))
    .sort((a, b) => b.projected - a.projected);

  if (data.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Not enough game history to show ranges.
      </p>
    );
  }

  return (
    <div className="bg-slate-50 rounded-lg p-4 mb-6 dark:bg-slate-800">
      <p className="text-xs uppercase tracking-wide text-slate-500 mb-3 dark:text-slate-400">
        Projection range (floor to ceiling)
      </p>

      <div style={{ height: Math.max(240, data.length * 40 + 40) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
          >
            <XAxis
              type="number"
              domain={[0, "auto"]}
              tick={{ fill: "#94a3b8", fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={{ fill: "#94a3b8", fontSize: 12 }}
            />
            <Tooltip content={<RangeTooltip />} />

            {/* Invisible bar up to the floor, so the visible bar starts there */}
            <Bar dataKey="floor" stackId="range" fill="transparent" />
            {/* Visible bar from the floor up to the ceiling */}
            <Bar
              dataKey="span"
              stackId="range"
              fill="#60a5fa"
              radius={[0, 4, 4, 0]}
            />

            {/* Projected points marker */}
            {data.map((row, idx) => (
              <ReferenceDot
                key={idx}
                x={row.projected}
                y={row.name}
                r={6}
                fill="#f59e0b"
                stroke="#ffffff"
                ifOverflow="extendDomain"
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
        Blue bar: floor to ceiling. Amber dot: projected points.
      </p>
    </div>
  );
}

export default RangeChart;
