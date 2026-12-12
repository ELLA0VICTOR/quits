import type { ReactNode } from "react";
import { TokenIcon } from "./Shared";

function Tile({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="tile">
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="vis">{children}</div>
    </div>
  );
}

export function Seeker() {
  return (
    <section className="seek band" id="seeker">
      <div className="wrap">
        <h2>Made for the Seeker.</h2>
        <div className="grid">
          <Tile
            title="Seeker verified badge"
            description="Organizers and payers who hold the Seeker Genesis Token get a badge, so you know who you're paying."
          >
            <span className="badge">
              <svg viewBox="0 0 30 30" aria-hidden="true">
                <circle cx="15" cy="15" r="14" fill="#2b3bff" />
                <path
                  d="M9 15.5l4 4 8-9"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
              Seeker verified
            </span>
          </Tile>
          <Tile
            title="Settle in SKR"
            description="Organizers on mainnet can ask for SKR instead of USDC. Its mint address comes from CoinGecko, not a hardcoded list."
          >
            <div className="coins">
              <TokenIcon kind="coin" symbol="JUP" />
              <span className="arrow"></span>
              <TokenIcon kind="coin" symbol="SKR" />
            </div>
          </Tile>
          <Tile
            title="Native, not a web wrapper"
            description="Built from the official Solana Mobile Expo template, with Mobile Wallet Adapter wiring kept intact. Tap-to-pay over NFC is being explored, and QR always works."
          >
            <div className="droid">
              <span>Expo</span>
              <span>React Native</span>
              <span>MWA</span>
              <span>Android</span>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}
