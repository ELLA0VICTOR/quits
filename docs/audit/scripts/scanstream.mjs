const re = /(^|[^A-Za-z0-9_])CG-[A-Za-z0-9_-]{20,}/g
let tail = '', bytes = 0, hits = 0, literal = 0
process.stdin.on('data', (b) => { bytes += b.length; const s = tail + b.toString('latin1'); for (const m of s.matchAll(re)) if (m.index >= Math.max(0, tail.length - 80)) hits++; literal += (b.toString('latin1').match(/CG-/gi) || []).length; tail = s.slice(-200) })
process.stdin.on('end', () => console.log(JSON.stringify({ bytesScanned: bytes, credentialShapedMatches: hits, literalCGcaseInsensitive: literal })))
