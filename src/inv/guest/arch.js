// The wooden entry arch from the event artwork (main entry arch with the round CRDB badge), drawn as an SVG so the
// pass on screen and the saved image share one picture. The QR sits in the opening: guests "walk through" it.
// Geometry (viewBox 400×440): the QR goes at x 75–325, y 160–410 (QR_BOX).
export const QR_BOX = { x: 75, y: 160, s: 250, w: 400, h: 440 };

const arc = (r, color, w) => `<path d="M${200 - r} 205A${r} ${r} 0 0 1 ${200 + r} 205" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const post = x => [0, 13, 26].map((d, i) => `<rect x="${x + d}" y="196" width="12" height="232" rx="6" fill="url(#w${i % 2})"/>`).join('')
  + [250, 330].map(y => `<rect x="${x - 2}" y="${y}" width="42" height="7" rx="3" fill="#3B220F"/>`).join('');
const acacia = (x, s, o, base = 440) => `<g transform="translate(${x} ${base}) scale(${s})" fill="#062E16" opacity="${o}"><path d="M-3 0 L-2 -70 Q-20 -95 -42 -104 L-38 -108 Q-14 -100 0 -84 Q10 -104 36 -112 L40 -108 Q16 -98 3 -72 L4 0Z"/><ellipse cx="0" cy="-112" rx="74" ry="14"/><ellipse cx="-30" cy="-120" rx="40" ry="10"/><ellipse cx="30" cy="-121" rx="42" ry="10"/></g>`;

export function archSvg() {
  const bands = [[172, '#4A2E19', 9], [163, '#8A5A34', 9], [154, '#6B4326', 9], [145, '#9A6A3F', 9], [136, '#5A3519', 7]];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="400" height="440">
<defs>
<linearGradient id="w0" x1="0" x2="1"><stop offset="0" stop-color="#4A2E19"/><stop offset=".5" stop-color="#9A6A3F"/><stop offset="1" stop-color="#4A2E19"/></linearGradient>
<linearGradient id="w1" x1="0" x2="1"><stop offset="0" stop-color="#3B220F"/><stop offset=".5" stop-color="#7A4E2D"/><stop offset="1" stop-color="#3B220F"/></linearGradient>
<linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3DAE49"/><stop offset="1" stop-color="#0B4F24"/></linearGradient>
</defs>
<path d="M0 440V418q20-10 40-2t40-4 40 3 40-5 40 4 40-3 40 4 40-5 40 3 40-2V440Z" fill="url(#gr)"/>
${post(28)}${post(334)}
${bands.map(([r, c, w]) => arc(r, c, w)).join('')}
${[-150, -120, -60, -30].map(a => `<rect x="196" y="28" width="8" height="46" rx="3" fill="#2E1A0B" transform="rotate(${a + 90} 200 205)"/>`).join('')}
<circle cx="200" cy="33" r="33" fill="#7A4E2D"/>
<circle cx="200" cy="33" r="27" fill="#FFF8EC" stroke="#14843C" stroke-width="4"/>
<text x="200" y="30" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="800" font-size="12" fill="#14843C">CRDB</text>
<text x="200" y="44" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="800" font-size="8.5" fill="#0B4F24">NI MIMI</text>
</svg>`;
}
export const archUrl = () => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(archSvg());

// The savanna behind the arch: Kilimanjaro in the mist, two acacias and grass (viewBox 1000×320, panel bottom).
export function sceneSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 320" width="1000" height="320" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8F5EA" stop-opacity=".0"/><stop offset="1" stop-color="#E8F5EA" stop-opacity=".22"/></linearGradient>
<linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E9B45"/><stop offset="1" stop-color="#0B4F24"/></linearGradient></defs>
<path d="M240 250 L420 120 Q470 92 500 95 Q540 92 585 122 L780 250Z" fill="#DDEFE0" opacity=".22"/>
<path d="M455 108 Q500 88 545 108 L530 116 Q500 108 470 116Z" fill="#fff" opacity=".55"/>
<rect x="0" y="180" width="1000" height="80" fill="url(#m)"/>
${acacia(120, 1.5, 0.9, 268)}${acacia(880, 1.25, 0.85, 270)}
<path d="M0 320V262q50-16 100-4t100-6 100 5 100-7 100 6 100-5 100 6 100-6 100 5 100-4V320Z" fill="url(#g2)"/>
</svg>`;
}
export const sceneUrl = () => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sceneSvg());
