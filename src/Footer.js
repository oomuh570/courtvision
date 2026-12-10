import "./Footer.css";

function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 py-12 mt-16">
      <div className="max-w-6xl mx-auto px-8">
        {/* Main Footer Content */}
        <div className="grid grid-cols-3 gap-8 mb-8">
          {/* About */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">
              🏀 CourtVision
            </h3>
            <p className="text-sm text-gray-400">
              AI-powered NBA Fantasy optimizer using machine learning and linear
              programming.
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">Quick Links</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="https://github.com/ochihaiomuha/courtvision"
                  className="text-gray-400 hover:text-white transition"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">Contact</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="mailto:ochihai.omuha@gmail.com"
                  className="text-gray-400 hover:text-white transition"
                >
                  Email
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/ochihaiomuha"
                  className="text-gray-400 hover:text-white transition"
                >
                  GitHub Profile
                </a>
              </li>
              <li>
                <a
                  href="https://linkedin.com/in/ochihaiomuha"
                  className="text-gray-400 hover:text-white transition"
                >
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <hr className="border-gray-700 mb-6" />

        {/* Bottom Footer */}
        <div className="flex flex-col md:flex-row justify-between items-center text-sm text-gray-400">
          <p>&copy; 2026 CourtVision. All rights reserved.</p>
          <div className="flex space-x-6 mt-4 md:mt-0">
            <a
              href="https://github.com/ochihaiomuha/courtvision"
              className="hover:text-white transition"
            >
              License
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
