// Small status badge showing how many players are loaded
function PlayerCount({ count }) {
  return (
    <div
      className="inline-flex items-center gap-3 border px-4 py-2"
      style={{
        borderColor: "rgb(var(--line))",
        backgroundColor: "rgb(var(--panel))",
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          backgroundColor: "rgb(var(--ember))",
          boxShadow: "0 0 8px rgb(var(--ember))",
        }}
      />
      <span
        style={{
          fontFamily: '"Big Shoulders Display", Impact, sans-serif',
          fontSize: 22,
          lineHeight: 1,
          color: "rgb(var(--ember))",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {count}
      </span>
      <span
        style={{
          fontFamily: '"Big Shoulders Display", Impact, sans-serif',
          fontSize: 14,
          textTransform: "uppercase",
          letterSpacing: "0.15em",
          color: "rgb(var(--muted))",
        }}
      >
        NBA players loaded
      </span>
    </div>
  );
}

export default PlayerCount;
