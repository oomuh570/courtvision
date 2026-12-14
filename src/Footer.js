// Site footer: project links and contact details, with no emojis
function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-black uppercase">
            Court<span className="text-ember">Vision</span>
          </p>
          <p className="mt-3 text-muted">
            AI-powered NBA fantasy optimizer using machine learning and linear
            programming.
          </p>
        </div>

        <div>
          <p className="font-display text-sm uppercase tracking-[0.3em] text-muted">
            Project
          </p>
          <ul className="mt-3 space-y-2">
            <li>
              <a
                href="https://github.com/oomuh570/courtvision"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ember"
              >
                Source code
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-display text-sm uppercase tracking-[0.3em] text-muted">
            Contact
          </p>
          <ul className="mt-3 space-y-2">
            <li>
              <a
                href="https://github.com/oomuh570"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ember"
              >
                GitHub profile
              </a>
            </li>
            <li>
              <a
                href="https://linkedin.com/in/ochihaiomuha"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ember"
              >
                LinkedIn
              </a>
            </li>
            <li>
              <a
                href="mailto:ochihai.omuha@gmail.com"
                className="hover:text-ember"
              >
                Email
              </a>
            </li>
          </ul>
        </div>
      </div>

      <p className="border-t border-line px-6 py-4 text-center text-sm text-muted">
        © 2026 Ochihai Omuha
      </p>
    </footer>
  );
}

export default Footer;
