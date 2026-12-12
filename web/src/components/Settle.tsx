function TxPanel() {
  return (
    <div className="tx">
      <div className="top">
        <span>One transaction</span>
        <b>payer → organizer</b>
      </div>
      <div className="ix">
        <span className="n">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <div>
          <h3>Open the organizer's USDC account</h3>
          <p>Created only if it doesn't exist yet, idempotently.</p>
        </div>
      </div>
      <div className="ix">
        <span className="n">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M4 8h13l-3-3M20 16H7l3 3" />
          </svg>
        </span>
        <div>
          <h3>Swap with ExactOut</h3>
          <p>
            Any token in, the exact share of USDC or SKR out, delivered to the
            organizer.
          </p>
        </div>
      </div>
      <div className="ix">
        <span className="n">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M6 4h9l3 3v13H6z M9 11h6M9 15h4" />
          </svg>
        </span>
        <div>
          <h3>Tag it with a memo</h3>
          <p>
            <code>quits:moj84CuM</code> ties the payment to the bill, so the
            organizer's phone can find it.
          </p>
        </div>
      </div>
      <div className="sig">
        <svg viewBox="0 0 26 26" aria-hidden="true">
          <circle cx="13" cy="13" r="12" fill="#ff5a36" />
          <path
            d="M8 13.5l3.2 3.2L18.5 9"
            fill="none"
            stroke="#1a120e"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        <div>
          A confirm sheet before every signature
          <span>
            What you pay, what they receive, the fee and the price timestamp.
          </span>
        </div>
      </div>
    </div>
  );
}

export function Settle() {
  return (
    <section className="settle band" id="settle">
      <div className="wrap">
        <div>
          <h2>You get the exact share. They sign once.</h2>
          <p className="lede">
            On mainnet, Quits asks Jupiter for an exact-output swap straight
            into the organizer's token account. If the payer already holds the
            settle token, it skips the swap and sends it directly. A memo tags
            every payment so the bill knows whose it is.
          </p>
          <div className="facts">
            <div>
              <b>1</b>
              <span>signature per payer, through Mobile Wallet Adapter</span>
            </div>
            <div>
              <b>0</b>
              <span>
                custom programs to trust. Only System, Token, Memo and Jupiter
              </span>
            </div>
          </div>
        </div>
        <TxPanel />
      </div>
    </section>
  );
}
