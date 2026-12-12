import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Attribution, Chip, TokenIcon } from "./Shared";
import type { Token } from "./Shared";

export function Receipt() {
  return (
    <svg className="receipt" viewBox="0 0 250 380" aria-hidden="true">
      <path
        d="M0 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 l10-10 l10 10 L250 370 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10 l-10-10 l-10 10Z"
        fill="#fff"
      />
      <g fontFamily="JetBrains Mono, monospace" fontSize="11" fill="#1a120e">
        <text x="125" y="44" textAnchor="middle" fontWeight="600" fontSize="13">
          TABLE 6
        </text>
        <text x="125" y="62" textAnchor="middle" fill="#8a7b72">
          dinner for four
        </text>
        <text x="22" y="100">
          Jollof, x2
        </text>
        <text x="228" y="100" textAnchor="end">
          28,000
        </text>
        <text x="22" y="122">
          Suya platter
        </text>
        <text x="228" y="122" textAnchor="end">
          34,500
        </text>
        <text x="22" y="144">
          Grilled fish
        </text>
        <text x="228" y="144" textAnchor="end">
          31,000
        </text>
        <text x="22" y="166">
          Drinks
        </text>
        <text x="228" y="166" textAnchor="end">
          18,500
        </text>
        <text x="22" y="188">
          Service
        </text>
        <text x="228" y="188" textAnchor="end">
          8,000
        </text>
        <line
          x1="22"
          y1="206"
          x2="228"
          y2="206"
          stroke="#1a120e"
          strokeDasharray="4 4"
        />
        <text x="22" y="232" fontWeight="600" fontSize="13">
          TOTAL NGN
        </text>
        <text x="228" y="232" textAnchor="end" fontWeight="600" fontSize="13">
          120,000
        </text>
        <text x="22" y="254" fill="#8a7b72">
          split 4 ways
        </text>
        <text x="228" y="254" textAnchor="end" fill="#8a7b72">
          30,000
        </text>
      </g>
      <g transform="translate(125 318) rotate(-12)">
        <rect
          x="-74"
          y="-24"
          width="148"
          height="48"
          rx="8"
          fill="none"
          stroke="#2b3bff"
          strokeWidth="3.5"
        />
        <text
          x="0"
          y="9"
          textAnchor="middle"
          fontFamily="Unbounded, sans-serif"
          fontWeight="800"
          fontSize="24"
          fill="#2b3bff"
        >
          QUITS
        </text>
      </g>
    </svg>
  );
}

const payments = [
  { address: "7xKp…9fQa", token: "JUP", verified: true },
  { address: "Ce3d…41Lw", token: "SOL", verified: false },
  { address: "9nRb…Vq2e", token: "USDC", verified: true },
] satisfies { address: string; token: Token; verified: boolean }[];

function qrCells() {
  let seed = 7;
  const cells = [];
  for (let y = 0; y < 29; y++) {
    for (let x = 0; x < 29; x++) {
      const finder = (x < 8 && y < 8) || (x > 20 && y < 8) || (x < 8 && y > 20);
      const center = x >= 11 && x <= 17 && y >= 11 && y <= 17;
      if (finder || center) continue;
      seed = (seed * 16807) % 2147483647;
      if (seed / 2147483647 > 0.52)
        cells.push(<rect key={y * 29 + x} x={x} y={y} width="1" height="1" />);
    }
  }
  return cells;
}

const cells = qrCells();

function MockQr() {
  return (
    <svg
      viewBox="0 0 29 29"
      shapeRendering="crispEdges"
      aria-label="Bill QR code"
    >
      <rect width="29" height="29" fill="#fff" />
      <g fill="#1a120e">{cells}</g>
      {[
        [0, 0],
        [22, 0],
        [0, 22],
      ].map(([x, y]) => (
        <g key={x + "-" + y} transform={`translate(${x} ${y})`}>
          <rect width="7" height="7" fill="#1a120e" />
          <rect x="1" y="1" width="5" height="5" fill="#fff" />
          <rect x="2" y="2" width="3" height="3" fill="#1a120e" />
        </g>
      ))}
      <rect x="11" y="11" width="7" height="7" rx="2" fill="#ff5a36" />
      <path
        d="M12.6 14.5h3.8"
        stroke="#1a120e"
        strokeWidth="1"
        strokeDasharray="1 .6"
      />
    </svg>
  );
}

const motionPreference = "(prefers-reduced-motion: reduce)";

export function PhoneOrganizer() {
  const [paid, setPaid] = useState(() =>
    window.matchMedia(motionPreference).matches ? 3 : 0,
  );
  const [toast, setToast] = useState(false);
  const [sender, setSender] = useState(payments[0].address);

  useEffect(() => {
    const media = window.matchMedia(motionPreference);
    let tickTimer = 0;
    let toastTimer = 0;
    let count = 0;

    const tick = () => {
      count = count >= payments.length ? 0 : count + 1;
      setPaid(count);
      if (count > 0) {
        setSender(payments[count - 1].address);
        setToast(true);
        toastTimer = window.setTimeout(() => setToast(false), 1900);
      }
      tickTimer = window.setTimeout(
        tick,
        count === payments.length ? 4200 : 2300,
      );
    };

    const sync = () => {
      window.clearTimeout(tickTimer);
      window.clearTimeout(toastTimer);
      count = 0;
      setPaid(media.matches ? payments.length : 0);
      setToast(false);
      if (!media.matches) tickTimer = window.setTimeout(tick, 1400);
    };
    if (!media.matches) tickTimer = window.setTimeout(tick, 1400);
    media.addEventListener("change", sync);

    return () => {
      window.clearTimeout(tickTimer);
      window.clearTimeout(toastTimer);
      media.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div className="ph org">
      <div className="scr">
        <div className={toast ? "toast on" : "toast"}>
          <i>q</i>
          <div>
            <b>Share received</b>
            <br />
            <span>NGN 30,000 from {sender}</span>
          </div>
        </div>
        <div className="app-top">
          <b>quits</b>
          <Chip>Mainnet</Chip>
        </div>
        <div>
          <div className="bill-h">Dinner, table 6</div>
          <div className="mut">NGN 120,000 · 4 people · receive USDC</div>
        </div>
        <div className="qr">
          <MockQr />
        </div>
        <div className="share">
          <span className="mut">Each pays</span>
          <strong>NGN 30,000</strong>
        </div>
        <div>
          <div className="share" style={{ marginBottom: 5 }}>
            <span>
              <b>{paid + 1} of 4</b> paid
            </span>
            <span className="mut">≈ 18.42 USDC each</span>
          </div>
          <div className="prog">
            <i style={{ width: ((paid + 1) / 4) * 100 + "%" }} />
          </div>
        </div>
        <div className="rows">
          <div className="row in" style={{ background: "#fff3ef" }}>
            <span className="dot" style={{ "--c": "#ff5a36" } as CSSProperties}>
              Y
            </span>
            <span>
              You
              <br />
              <span className="mut">paid the bill</span>
            </span>
            <span className="amt" style={{ color: "#1a120e" }}>
              share
            </span>
          </div>
          {payments.map((payment, index) => (
            <div
              className={index < paid ? "row in" : "row"}
              key={payment.address}
            >
              <TokenIcon
                symbol={payment.token}
                kind="dot"
                label={payment.token[0]}
              />
              <span>
                {payment.address}
                {payment.verified && (
                  <>
                    {" "}
                    <Chip
                      sgt
                      style={{
                        fontFamily: "var(--font-body)",
                        padding: "1px 6px",
                      }}
                    >
                      SGT
                    </Chip>
                  </>
                )}
                <br />
                <span className="mut">via {payment.token}</span>
              </span>
              <span className="amt">+18.42</span>
            </div>
          ))}
        </div>
        <Attribution />
      </div>
    </div>
  );
}

export function PhonePayer() {
  return (
    <div className="ph pay">
      <div className="scr">
        <div className="app-top">
          <b>quits</b>
          <Chip>EUR</Chip>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            flexWrap: "wrap",
          }}
        >
          <span className="mut">Pay</span>
          <b>4Hq2…mZ1c</b>
          <Chip sgt>Seeker verified</Chip>
        </div>
        <div>
          <div className="mut">Your share</div>
          <div className="big">€17.05</div>
          <div className="mut">= NGN 30,000 · rate 12s ago</div>
        </div>
        <div className="mut" style={{ fontWeight: "600", color: "#1a120e" }}>
          Pay with
        </div>
        <div className="pw">
          <div className="tok best">
            <TokenIcon symbol="USDC" />
            <span>
              <b>USDC</b>
              <em>No swap needed</em>
            </span>
            <span className="r">18.42</span>
          </div>
          <div className="tok">
            <TokenIcon symbol="JUP" />
            <span>
              <b>JUP</b>
              <em>You're up 18% on JUP</em>
            </span>
            <span className="r">31.6</span>
          </div>
          <div className="tok off">
            <TokenIcon symbol="BONK" />
            <span>
              <b>BONK</b>
              <em>Pool too thin for this payment</em>
            </span>
            <span className="r">skip</span>
          </div>
        </div>
        <div className="paybtn">Pay with USDC</div>
        <Attribution />
      </div>
    </div>
  );
}
