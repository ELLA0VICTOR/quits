export function TryIt() {
  return (
    <section className="try band" id="try">
      <div className="wrap">
        <div>
          <h2>Try it on devnet in a few minutes.</h2>
          <p className="lede">
            Judges and the curious can run the whole flow on an Android emulator
            with free devnet SOL. Prices still come from mainnet market data,
            labelled as a reference rate.
          </p>
        </div>
        <div className="path">
          <div>
            <i>
              <svg
                viewBox="0 0 26 26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <rect x="4" y="7" width="18" height="13" rx="3" />
                <path d="M8 7V5h10v2M13 11v5" />
              </svg>
            </i>
            <div>
              <h3>Install Fake Wallet</h3>
              <p>
                From the{" "}
                <a
                  href="https://github.com/solana-mobile/mobile-wallet-adapter/releases"
                  target="_blank"
                  rel="noopener"
                >
                  Mobile Wallet Adapter releases
                </a>{" "}
                page.
              </p>
            </div>
          </div>
          <div>
            <i>
              <svg
                viewBox="0 0 26 26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M13 4v12M8 11l5 5 5-5M5 21h16" />
              </svg>
            </i>
            <div>
              <h3>Install the Quits APK</h3>
              <p>The signed release will be linked here and in the README.</p>
            </div>
          </div>
          <div>
            <i>
              <svg
                viewBox="0 0 26 26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M13 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
              </svg>
            </i>
            <div>
              <h3>Connect and airdrop</h3>
              <p>
                Pick devnet, connect Fake Wallet and tap the airdrop button for
                1 SOL. If it's rate-limited, use{" "}
                <a
                  href="https://faucet.solana.com"
                  target="_blank"
                  rel="noopener"
                >
                  faucet.solana.com
                </a>
                .
              </p>
            </div>
          </div>
          <div>
            <i>
              <svg
                viewBox="0 0 26 26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M6 13.5l4.5 4.5L20 8" />
              </svg>
            </i>
            <div>
              <h3>Open a bill and pay</h3>
              <p>
                Paste the demo bill link, pay in SOL with one signature and
                watch the receipt come back with an explorer link.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
