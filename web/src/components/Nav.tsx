import { Button } from "./Shared";

export function Nav() {
  return (
    <nav>
      <div className="wrap">
        <a className="mark" href="#top" aria-label="Quits home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <rect x="2" y="2" width="28" height="28" rx="9" fill="#1a120e" />
            <path
              d="M9 16h14"
              stroke="#ff5a36"
              strokeWidth="3"
              strokeDasharray="3 3"
            />
            <circle
              cx="16"
              cy="16"
              r="7.5"
              fill="none"
              stroke="#fff"
              strokeWidth="3"
            />
            <path
              d="M20 20l4 4"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          quits
        </a>
        <div className="links">
          <a href="#how">How it works</a>
          <a href="#rank">Pay with</a>
          <a href="#settle">Settlement</a>
          <a href="#seeker">Seeker</a>
          <a href="#try">Try it</a>
        </div>
        <Button kind="download">Get the APK</Button>
      </div>
    </nav>
  );
}
