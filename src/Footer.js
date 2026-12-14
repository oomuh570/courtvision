// Site footer: copyright, project link, and contact links
const LINK_STYLE = {
  color: "rgb(var(--chalk))",
  fontFamily: '"Big Shoulders Display", Impact, sans-serif',
  fontSize: 16,
  textTransform: "uppercase",
  letterSpacing: "0.12em",
  textDecoration: "none",
};

const HEADING_STYLE = {
  color: "rgb(var(--muted))",
  fontFamily: '"Big Shoulders Display", Impact, sans-serif',
  fontSize: 14,
  textTransform: "uppercase",
  letterSpacing: "0.2em",
  marginBottom: 12,
};

function Footer() {
  return (
    <footer
      className="mt-16 border-t px-6 py-10"
      style={{
        borderColor: "rgb(var(--line))",
        backgroundColor: "rgb(var(--panel))",
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:justify-between">
        <p
          style={{
            color: "rgb(var(--muted))",
            fontSize: 14,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          © 2026 CourtVision
        </p>

        <div>
          <p style={HEADING_STYLE}>Project</p>
          <ul className="space-y-2">
            <li>
              <a
                href="https://github.com/oomuh570/courtvision"
                target="_blank"
                rel="noopener noreferrer"
                style={LINK_STYLE}
              >
                Source code
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p style={HEADING_STYLE}>Contact</p>
          <ul className="space-y-2">
            <li>
              <a
                href="https://github.com/oomuh570"
                target="_blank"
                rel="noopener noreferrer"
                style={LINK_STYLE}
              >
                GitHub profile
              </a>
            </li>
            <li>
              <a
                href="https://www.linkedin.com/in/ochi-omuha/"
                target="_blank"
                rel="noopener noreferrer"
                style={LINK_STYLE}
              >
                LinkedIn
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
