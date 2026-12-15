import { repoUrl } from "./Shared";

export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <span>Quits, built for the Long Tail 2026 Seeker track</span>
        <span>
          Prices and market data by{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener"
          >
            CoinGecko API
          </a>
        </span>
        <span>
          Code by{" "}
          <a href={repoUrl} target="_blank" rel="noopener">
            ELLA0VICTOR
          </a>
        </span>
        <span>
          <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a>
        </span>
      </div>
    </footer>
  );
}
