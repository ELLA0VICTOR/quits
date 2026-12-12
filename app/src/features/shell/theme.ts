export const quits = {
  color: {
    tomato: '#ff5a36',
    tomatoDark: '#e2421f',
    // Tomato-family text on light backgrounds (5.98:1 on white). Plain tomato is 3.1:1, so fills only.
    tomatoText: '#b8321a',
    // Hard shadow under ink buttons that sit on tomato.
    tomatoDeep: '#7a1f0b',
    ink: '#1a120e',
    inkSoft: '#2a1f1a',
    paper: '#ffffff',
    surface: '#faf6f2',
    chip: '#f1ebe6',
    line: '#ece3dc',
    dashed: '#e5d9d0',
    muted: '#6b5c53',
    placeholder: '#7a6b62',
    cobalt: '#2b3bff',
    cobaltTint: '#e9ebff',
    success: '#0f7a3c',
    successText: '#d6f0e0',
    best: '#fff7f4',
    organizer: '#fff3ef',
    panelText: '#f6efe9',
    panelMuted: '#cdbfb6',
    panelLine: '#4a3a32',
    panelTrack: '#3a2c25',
    onTomatoMuted: '#3a2620',
    glass: '#ffffff40',
    overlay: '#1a120e99',
    sun: '#ffc23d',
    mint: '#7fd6a8',
    lilac: '#c9b6ff',
  },
  font: {
    display: 'QuitsDisplay700',
    wordmark: 'QuitsDisplay800',
    body: 'QuitsBody400',
    medium: 'QuitsBody500',
    semibold: 'QuitsBody600',
    bold: 'QuitsBody700',
    mono: 'QuitsMono400',
    monoBold: 'QuitsMono600',
  },
  space: { screen: 20, block: 12, row: 8 },
  radius: { chip: 999, row: 14, token: 18, qr: 24, button: 16, panel: 28 },
  border: { qr: 2, token: 1.5 },
  shadow: { bestToken: 5 },
  motion: { press: 90, row: 450, toast: 500, toastHold: 1900, progress: 600, reveal: 500 },
}

const tokenColors: Record<string, string> = {
  USDC: '#2775ca',
  JUP: '#2bb673',
  SOL: '#9945ff',
  BONK: '#f2a900',
  SKR: quits.color.ink,
}

export function tokenColor(symbol: string) {
  return tokenColors[symbol] ?? '#6b5d55'
}

const avatarFills = [quits.color.sun, quits.color.mint, quits.color.lilac]

// Stable accent for an address or name, so the same payer keeps the same colour.
export function avatarColor(key: string) {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return avatarFills[Math.abs(hash) % avatarFills.length]
}

// Ink text on light fills, paper text on dark fills (WCAG relative luminance).
export function textOn(fill: string) {
  const hex = fill.replace('#', '').slice(0, 6)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return l > 0.22 ? quits.color.ink : quits.color.paper
}
