export const quits = {
  color: {
    tomato: '#ff5a36',
    tomatoDark: '#e2421f',
    ink: '#1a120e',
    paper: '#ffffff',
    surface: '#faf6f2',
    chip: '#f1ebe6',
    line: '#ece3dc',
    dashed: '#e5d9d0',
    muted: '#7a6b62',
    placeholder: '#a89a91',
    cobalt: '#2b3bff',
    cobaltTint: '#e9ebff',
    success: '#0f7a3c',
    best: '#fff7f4',
    organizer: '#fff3ef',
    panelText: '#f6efe9',
    panelMuted: '#cdbfb6',
    panelLine: '#4a3a32',
    overlay: '#1a120e70',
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
  space: { screen: 16, block: 10, row: 6 },
  radius: { chip: 999, row: 12, token: 14, qr: 16, button: 14, panel: 28 },
  border: { qr: 2, token: 1.5 },
  shadow: { bestToken: 3 },
  motion: { row: 450, toast: 500, toastHold: 1900, progress: 600 },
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
