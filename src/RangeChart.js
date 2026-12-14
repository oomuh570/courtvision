import {
  Bar,
  BarChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartColors } from "./chartTheme";

// Shows floor, projected, and ceiling when you hover over a player's bar
function RangeTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const c = chartColors();
  const row = payload[0].payload;

  const boxStyle = {
    backgroundColor: c.panel,
    border: `1px solid ${c.line}`,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
    padding: "12px 14px",
    minWidth: 180,
  };
  const nameStyle = {
    color: c.chalk,
    fontFamily: '"Big Shoulders Display", Impact, sans-serif',
    fontSize: 16,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    marginBottom: 6,
  };
  const rowStyle = {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    fontSize: 14,
    color: c.chalk,
    fontVariantNumeric: "tabular-nums",
  };
  const labelStyle = { color: c.tick };

  return (
    <div style={boxStyle}>
      <p style={nameStyle}>{row.name}</p>
      <div style={rowStyle}>
        <span style={labelStyle}>Floor</span>
        <span>{row.floor.toFixed(1)}</span>
      </div>
      <div style={rowStyle}>
        <span style={labelStyle}>Projected</span>
        <span>{row.projected.toFixed(1)}</span>
      </div>
      <div style={rowStyle}>
        <span style={labelStyle}>Ceiling</span>
        <span>{row.ceiling.toFixed(1)}</span>
      </div>
    </div>
  );
}

// Floor-to-ceiling bars for each player, with a dot at the projected points
function RangeChart({ players }) {
  const c = chartColors();
  const TICK = { fill: c.tick, fontSize: 12 };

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
      <p className="text-sm text-muted">
        Not enough game history to show ranges.
      </p>
    );
  }

  return (
    <div className="border border-line bg-panel p-6">
      <p className="mb-4 font-display text-lg uppercase tracking-[0.2em] text-muted">
        Projection range (floor to ceiling)
      </p>

      <div style={{ height: Math.max(240, data.length * 40 + 40) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
          >
            <XAxis type="number" domain={[0, "auto"]} tick={TICK} />
            <YAxis type="category" dataKey="name" width={150} tick={TICK} />
            <Tooltip
              content={<RangeTooltip />}
              cursor={{ fill: c.line, fillOpacity: 0.15 }}
            />

            {/* Invisible bar up to the floor, so the visible bar starts there */}
            <Bar dataKey="floor" stackId="range" fill="transparent" />
            {/* Visible bar from the floor up to the ceiling */}
            <Bar dataKey="span" stackId="range" fill={c.ember} />

            {/* Projected points marker */}
            {data.map((row, idx) => (
              <ReferenceDot
                key={idx}
                x={row.projected}
                y={row.name}
                r={6}
                fill={c.dot}
                stroke={c.dotStroke}
                ifOverflow="extendDomain"
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-sm text-muted">
        Orange bar: floor to ceiling. Dot: projected points.
      </p>
    </div>
  );
}

export default RangeChart;
