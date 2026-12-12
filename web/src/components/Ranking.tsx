import { TokenIcon } from "./Shared";
import type { Token } from "./Shared";

function RuleList() {
  return (
    <div className="rules">
      <div className="rule">
        <div>
          Price shows when it was fetched
          <span>Proxy fetch time on each card</span>
        </div>
        <b>timestamp</b>
      </div>
      <div className="rule">
        <div>
          Enough to cover the share
          <span>Value held, with headroom for movement</span>
        </div>
        <b>+5%</b>
      </div>
      <div className="rule">
        <div>
          Deep enough pool
          <span>Top pool liquidity against the payment size</span>
        </div>
        <b>20×</b>
      </div>
      <div className="rule">
        <div>
          Low price impact<span>Checked on the swap quote when you tap</span>
        </div>
        <b>&lt; 1%</b>
      </div>
    </div>
  );
}

function TokenCard({
  symbol,
  title,
  reason,
  tag,
  tone,
}: {
  symbol: Token;
  title: string;
  reason: string;
  tag: string;
  tone?: "best" | "off";
}) {
  return (
    <div className={tone ? "card " + tone : "card"}>
      <TokenIcon symbol={symbol} />
      <div>
        <h3>{title}</h3>
        <p>{reason}</p>
      </div>
      <span className="tag">{tag}</span>
    </div>
  );
}

export function Ranking() {
  return (
    <section className="rank band" id="rank">
      <div className="wrap">
        <div>
          <h2>It tells you which token to spend.</h2>
          <p className="lede">
            For every token you hold, Quits checks CoinGecko for price,
            freshness, pool depth and your profit or loss, then puts the
            sensible choice on top with a plain reason.
          </p>
          <RuleList />
          <div className="order">
            <span>Settle token first</span>
            <i>then</i>
            <span>Profit over loss</span>
            <i>then</i>
            <span>Deeper liquidity</span>
          </div>
          <p className="cg">
            Profit or loss is never guessed. If that data is unavailable, the
            card says so. Data by{" "}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener"
            >
              CoinGecko API
            </a>
            .
          </p>
        </div>
        <div>
          <div className="cards">
            <TokenCard
              symbol="USDC"
              title="USDC · 18.42"
              reason="No swap needed"
              tag="Best"
              tone="best"
            />
            <TokenCard
              symbol="JUP"
              title="JUP · 31.6"
              reason="You're up 18% on JUP"
              tag="Good"
            />
            <TokenCard
              symbol="SOL"
              title="SOL · 0.091"
              reason="Deep liquidity, small swap"
              tag="Good"
            />
            <TokenCard
              symbol="BONK"
              title="BONK"
              reason="You're down 30% on BONK, paying with it locks in the loss"
              tag="Last"
              tone="off"
            />
            <TokenCard
              symbol="?"
              title="A thinly traded token"
              reason="Pool too thin for this payment"
              tag="Skipped"
              tone="off"
            />
          </div>
          <p className="sample">
            Sample wallet and amounts, showing the kinds of reasons the app
            gives.
          </p>
        </div>
      </div>
    </section>
  );
}
