import { Button } from "./Shared";
import { PhoneOrganizer, PhonePayer, Receipt } from "./Phones";

export function Hero() {
  return (
    <header className="hero band" id="top">
      <div className="wrap">
        <div>
          <h1>
            <span>Split the bill.</span>
            <span>Call it quits.</span>
          </h1>
          <p className="lede">
            One person paid. Everyone else scans a QR code, sees their share in
            their own currency and pays with whatever token they hold. The
            organizer gets exact USDC, tagged on-chain, in one signature each.
          </p>
          <div className="cta">
            <Button kind="download">Download for Android</Button>
            <Button kind="source">Source on GitHub</Button>
          </div>
          <div className="meta">
            <span>Native Android for Solana Mobile</span>
            <span>Mobile Wallet Adapter</span>
            <span>Data by CoinGecko API</span>
          </div>
        </div>

        <div
          className="stage"
          aria-label="Quits app screens: a bill being paid"
        >
          <Receipt />

          <PhoneOrganizer />

          <PhonePayer />
        </div>
      </div>
      <p className="sample">Screens use sample figures and addresses.</p>
    </header>
  );
}
