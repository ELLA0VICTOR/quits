import { useEffect, useRef, useState } from "react";

function TornReceipt() {
  const receipt = useRef<HTMLDivElement>(null);
  const [torn, setTorn] = useState(false);

  useEffect(() => {
    if (!receipt.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTorn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(receipt.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={torn ? "tear go" : "tear"} ref={receipt}>
      <div className="stub">
        <div className="k">Organizer paid</div>
        <div className="v">NGN 120,000</div>
        <div className="k">split 4 ways</div>
        <span className="cur">receives USDC</span>
      </div>
      <div className="stub">
        <div className="k">Organizer's share</div>
        <div className="v">NGN 30,000</div>
        <div className="k">already paid</div>
        <span className="cur">Lagos</span>
      </div>
      <div className="stub">
        <div className="k">Friend in euros</div>
        <div className="v">€17.05</div>
        <div className="k">pays with JUP</div>
        <span className="cur">EUR</span>
      </div>
      <div className="stub">
        <div className="k">Friend in shillings</div>
        <div className="v">KES 2,376</div>
        <div className="k">pays with SOL</div>
        <span className="cur">KES</span>
      </div>
      <div className="stub">
        <div className="k">Friend in dollars</div>
        <div className="v">$18.42</div>
        <div className="k">pays with USDC</div>
        <span className="cur">USD</span>
      </div>
    </div>
  );
}

function Steps() {
  return (
    <div className="steps">
      <div>
        <svg
          viewBox="0 0 44 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <rect x="8" y="4" width="28" height="36" rx="4" />
          <path d="M15 15h14M15 22h14M15 29h8" />
        </svg>
        <h3>Make the bill</h3>
        <p>
          Total, currency, number of people, and whether you want USDC or SKR
          back. Creating a bill signs nothing.
        </p>
      </div>
      <div>
        <svg
          viewBox="0 0 44 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <rect x="5" y="5" width="13" height="13" rx="2" />
          <rect x="26" y="5" width="13" height="13" rx="2" />
          <rect x="5" y="26" width="13" height="13" rx="2" />
          <path d="M26 26h5v5h-5zM34 34h5v5h-5zM34 26h5M26 39h4" />
        </svg>
        <h3>Show the QR</h3>
        <p>
          Friends scan it with Quits. On an emulator they can paste the bill
          link instead.
        </p>
      </div>
      <div>
        <svg
          viewBox="0 0 44 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <circle cx="22" cy="22" r="16" />
          <path d="M6 22h32M22 6c-6 5-6 27 0 32M22 6c6 5 6 27 0 32" />
        </svg>
        <h3>Pay in your terms</h3>
        <p>
          Each friend sees the share in their own currency and a ranked list of
          which token to pay with.
        </p>
      </div>
      <div>
        <svg
          viewBox="0 0 44 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <path d="M8 23l9 9 19-20" />
        </svg>
        <h3>Watch it fill in</h3>
        <p>
          The bill screen updates as each payment lands, with a notification for
          every share.
        </p>
      </div>
    </div>
  );
}

export function Split() {
  return (
    <section className="split band" id="how">
      <div className="wrap">
        <div className="head">
          <h2>One bill, four currencies, nobody doing maths at the table.</h2>
          <p className="lede">
            The organizer sets the total in their own currency and how many
            people are splitting it. Each friend's phone does the conversion for
            them, using USDC as the bridge and live CoinGecko rates.
          </p>
        </div>
        <TornReceipt />
        <p className="sample">
          Illustrative amounts. The app converts with live CoinGecko rates and
          shows each rate's timestamp under the amount.
        </p>

        <Steps />
      </div>
    </section>
  );
}
