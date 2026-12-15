import type { CSSProperties, ReactNode } from "react";

export const repoUrl = "https://github.com/ELLA0VICTOR/quits";
export const apkUrl = repoUrl + "/releases/download/v0.5.5/quits-v0.5.5.apk";

export function Button({
  kind,
  children,
}: {
  kind: "download" | "source";
  children: ReactNode;
}) {
  return kind === "download" ? (
    <a className="btn solid" href={apkUrl}>
      {children}
    </a>
  ) : (
    <a className="btn" href={repoUrl} target="_blank" rel="noopener">
      {children}
    </a>
  );
}

export function Chip({
  children,
  sgt = false,
  style,
}: {
  children: ReactNode;
  sgt?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span className={sgt ? "chip sgt" : "chip"} style={style}>
      {children}
    </span>
  );
}

const tokenColors = {
  USDC: "#2775ca",
  JUP: "#2bb673",
  SOL: "#9945ff",
  BONK: "#f2a900",
  SKR: "#1a120e",
  "?": "#6b5d55",
};

export type Token = keyof typeof tokenColors;

export function TokenIcon({
  symbol,
  kind = "ic",
  label,
}: {
  symbol: Token;
  kind?: "ic" | "coin" | "dot";
  label?: string;
}) {
  return (
    <span
      className={kind}
      style={{ "--c": tokenColors[symbol] } as CSSProperties}
    >
      {label ?? symbol}
    </span>
  );
}

export function Attribution() {
  return (
    <div className="attr">
      Data by{" "}
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener">
        CoinGecko API
      </a>
    </div>
  );
}
