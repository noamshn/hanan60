// Generates the "Hanan peeks in" SVGs, one per question.
// Every peek SVG is drawn with the EDGE AT THE BOTTOM: fingers grip the bottom edge, and the host page
// rotates / places it against an edge (the answers, the question card...). See PEEKS in assets/host.js.
// Usage: node tools/peek-gen.js   -> writes assets/peek/*.svg
const fs = require('fs');
const path = require('path');

const SKIN = '#c99270', SKIN_D = '#c48a66', LINE = '#8a5a40';
const heart = (x, y, s, fill = '#ff3d6e', stroke = '#b0183e') =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0,6 C0,-6 -18,-6 -18,6 C-18,18 0,26 0,32 C0,26 18,18 18,6 C18,-6 0,-6 0,6 Z" fill="${fill}" stroke="${stroke}" stroke-width="${2 / s}"/>`;
const flake = (x, y, r) => `<g stroke="#ffffff" stroke-width="3" stroke-linecap="round" transform="translate(${x} ${y})">` +
  [0, 60, 120].map((a) => `<line x1="${-r}" y1="0" x2="${r}" y2="0" transform="rotate(${a})"/>`).join('') + '</g>';
const holdingHand = (y) => `<rect x="-20" y="${y}" width="40" height="38" rx="14" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>
  <path d="M-20,${y + 13} L20,${y + 13} M-20,${y + 25} L20,${y + 25}" stroke="${LINE}" stroke-width="1.5"/>`;

// ---- face parts (coordinates of the big avatar: head centre 190,198) ----
const BROWS = {
  normal: `<path d="M140,172 Q158,163 176,170" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>
           <path d="M204,170 Q222,163 240,172" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  raised: `<path d="M140,164 Q158,150 176,160" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>
           <path d="M204,160 Q222,150 240,164" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  angry: `<path d="M142,162 L178,175" stroke="#4a4540" stroke-width="6" stroke-linecap="round"/>
          <path d="M202,175 L238,162" stroke="#4a4540" stroke-width="6" stroke-linecap="round"/>`,
};
const EYES = {
  smile: `<path d="M146,203 Q157,193 168,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>
          <path d="M212,203 Q223,193 234,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  open: `<circle cx="157" cy="201" r="6" fill="#2d2520"/><circle cx="223" cy="201" r="6" fill="#2d2520"/>
         <circle cx="159" cy="199" r="2" fill="#fff"/><circle cx="225" cy="199" r="2" fill="#fff"/>`,
  wink: `<circle cx="157" cy="201" r="6" fill="#2d2520"/><circle cx="159" cy="199" r="2" fill="#fff"/>
         <path d="M212,203 Q223,193 234,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  scared: `<circle cx="157" cy="201" r="11" fill="#fff" stroke="#2d2520" stroke-width="2"/><circle cx="157" cy="202" r="4" fill="#2d2520"/>
           <circle cx="223" cy="201" r="11" fill="#fff" stroke="#2d2520" stroke-width="2"/><circle cx="223" cy="202" r="4" fill="#2d2520"/>`,
  hearts: heart(157, 192, 0.5, '#e21b3c', '#9b0f22') + heart(223, 192, 0.5, '#e21b3c', '#9b0f22'),
};
const MOUTH = {
  grin: `<path d="M152,256 Q190,306 228,256 Q190,264 152,256 Z" fill="#7a2e2a" stroke="#5a1f1c" stroke-width="2" stroke-linejoin="round"/>
         <path d="M157,258 Q190,265 223,258 Q219,272 190,274 Q161,272 157,258 Z" fill="#fff"/>`,
  smirk: `<path d="M160,262 Q192,284 224,256" stroke="#5a1f1c" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  oh: `<ellipse cx="190" cy="268" rx="15" ry="19" fill="#7a2e2a" stroke="#5a1f1c" stroke-width="2"/>`,
  pacifier: `<ellipse cx="190" cy="268" rx="30" ry="16" fill="#ff9ec8" stroke="#d0578f" stroke-width="2.5"/>
             <circle cx="190" cy="268" r="8" fill="#fff" stroke="#d0578f" stroke-width="2"/>
             <circle cx="190" cy="291" r="12" fill="none" stroke="#ff6fb5" stroke-width="5"/>`,
};

function head({ eyes = 'smile', mouth = 'grin', brows = 'normal' } = {}) {
  return `
  <ellipse cx="113" cy="208" rx="14" ry="22" fill="${SKIN_D}" stroke="${LINE}" stroke-width="2"/>
  <ellipse cx="267" cy="208" rx="14" ry="22" fill="${SKIN_D}" stroke="${LINE}" stroke-width="2"/>
  <ellipse cx="190" cy="198" rx="78" ry="96" fill="url(#skin)" stroke="${LINE}" stroke-width="2.5"/>
  <ellipse cx="168" cy="130" rx="26" ry="12" fill="#fff" opacity="0.25" transform="rotate(-18 168 130)"/>
  <path d="M114,214 C108,170 122,138 146,126 C140,142 128,160 126,214 Z" fill="#5d5853"/>
  <path d="M266,214 C272,170 258,138 234,126 C240,142 252,160 254,214 Z" fill="#5d5853"/>
  ${BROWS[brows]}
  ${EYES[eyes]}
  <rect x="131" y="180" width="52" height="42" rx="19" fill="#fff" fill-opacity="0.12" stroke="#6f6f74" stroke-width="3.5"/>
  <rect x="197" y="180" width="52" height="42" rx="19" fill="#fff" fill-opacity="0.12" stroke="#6f6f74" stroke-width="3.5"/>
  <path d="M183,197 Q190,190 197,197" stroke="#6f6f74" stroke-width="3" fill="none"/>
  <line x1="131" y1="196" x2="113" y2="200" stroke="#6f6f74" stroke-width="3"/>
  <line x1="249" y1="196" x2="267" y2="200" stroke="#6f6f74" stroke-width="3"/>
  <path d="M190,210 Q183,233 178,240 Q187,249 199,244" stroke="${LINE}" stroke-width="3" stroke-linecap="round" fill="none"/>
  <circle cx="148" cy="244" r="13" fill="#e0806f" opacity="0.3"/><circle cx="232" cy="244" r="13" fill="#e0806f" opacity="0.3"/>
  ${MOUTH[mouth]}`;
}

// Fingers curled over the bottom edge (the edge is the bottom of the 380x250 box, y 70..320).
function grip(x) {
  return [0, 17, 34, 51].map((d, i) =>
    `<rect x="${x + d}" y="${288 + (i === 0 || i === 3 ? 6 : 0)}" width="16" height="44" rx="8" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>`).join('');
}

// ---- things on the head (head coordinates) ----
const HATS = {
  hardhat: `
    <path d="M106,172 C106,66 274,66 274,172 Z" fill="#ffcc00" stroke="#c99700" stroke-width="3"/>
    <path d="M190,74 L190,170" stroke="#e0b000" stroke-width="10" stroke-linecap="round"/>
    <rect x="90" y="160" width="200" height="18" rx="9" fill="#ffd633" stroke="#c99700" stroke-width="3"/>`,
  propeller: `
    <path d="M112,160 C112,78 268,78 268,160 Z" fill="#26c6da" stroke="#00838f" stroke-width="3"/>
    <path d="M190,80 C165,84 140,112 132,158 L160,158 C163,120 176,96 190,80 Z" fill="#ffcc00"/>
    <path d="M190,80 C215,84 240,112 248,158 L220,158 C217,120 204,96 190,80 Z" fill="#e21b3c"/>
    <rect x="106" y="150" width="168" height="15" rx="7" fill="#00838f"/>
    <line x1="190" y1="80" x2="190" y2="67" stroke="#444" stroke-width="4"/>
    <ellipse cx="168" cy="65" rx="23" ry="6" fill="#ffcc00" stroke="#c99700" stroke-width="2"/>
    <ellipse cx="212" cy="65" rx="23" ry="6" fill="#e21b3c" stroke="#9b0f22" stroke-width="2"/>
    <circle cx="190" cy="66" r="5" fill="#333"/>`,
  bonnet: `
    <path d="M96,236 C84,118 138,80 190,80 C242,80 296,118 284,236 L264,236 C266,140 232,108 190,108 C148,108 114,140 116,236 Z"
          fill="#bfe6ff" stroke="#6fb6e6" stroke-width="3"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${122 + i * 22.5}" cy="${112 + Math.abs(3 - i) * 4}" r="7" fill="#ffffff" stroke="#9fd0f0" stroke-width="2"/>`).join('')}`,
  chef: `
    <circle cx="148" cy="104" r="30" fill="#fff" stroke="#c8c8c8" stroke-width="2.5"/>
    <circle cx="232" cy="104" r="30" fill="#fff" stroke="#c8c8c8" stroke-width="2.5"/>
    <circle cx="190" cy="94" r="34" fill="#fff" stroke="#c8c8c8" stroke-width="2.5"/>
    <rect x="118" y="112" width="144" height="34" rx="7" fill="#fff" stroke="#c8c8c8" stroke-width="2.5"/>`,
  poop: `
    <path d="M150,120 C150,100 202,96 208,114 C220,116 214,132 198,128 L196,144 C194,151 187,151 187,143 L187,130
             C177,136 164,134 160,128 L158,139 C156,146 150,146 150,137 Z" fill="#f7f7f0" stroke="#bdbda8" stroke-width="2"/>`,
  beret: `
    <ellipse cx="176" cy="112" rx="84" ry="30" fill="#4b6b2e" stroke="#2f4a1a" stroke-width="3" transform="rotate(-12 176 112)"/>
    <circle cx="128" cy="126" r="9" fill="#d4af37" stroke="#8a6d15" stroke-width="2"/>`,
  salute: `
    <path d="M300,190 L370,300" stroke="${LINE}" stroke-width="38" stroke-linecap="round"/>
    <path d="M300,190 L370,300" stroke="${SKIN}" stroke-width="34" stroke-linecap="round"/>
    <g transform="translate(272 150) rotate(-40)">
      <rect x="-15" y="-34" width="30" height="66" rx="12" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>
      <path d="M-5,-30 L-5,22 M5,-30 L5,22" stroke="${LINE}" stroke-width="1.5"/>
    </g>`,
  headphones: `
    <path d="M106,206 C106,64 274,64 274,206" stroke="#2b2b2b" stroke-width="13" fill="none"/>
    <rect x="94" y="182" width="32" height="54" rx="13" fill="#e21b3c" stroke="#222" stroke-width="3"/>
    <rect x="254" y="182" width="32" height="54" rx="13" fill="#e21b3c" stroke="#222" stroke-width="3"/>`,
  beanie: `
    <path d="M110,166 C110,68 270,68 270,166 Z" fill="#e21b3c" stroke="#9b0f22" stroke-width="3"/>
    <path d="M150,82 L150,150 M190,72 L190,150 M230,82 L230,150" stroke="#c2142f" stroke-width="5"/>
    <rect x="102" y="144" width="176" height="28" rx="13" fill="#fff" stroke="#cfcfcf" stroke-width="2.5"/>
    <circle cx="190" cy="66" r="19" fill="#fff" stroke="#cfcfcf" stroke-width="2.5"/>`,
  cap: `
    <path d="M116,152 C116,84 264,84 264,152 Z" fill="#1368ce" stroke="#0b4a9a" stroke-width="3"/>
    <ellipse cx="132" cy="154" rx="58" ry="13" fill="#0b4a9a"/>
    <circle cx="190" cy="88" r="6" fill="#0b4a9a"/>
    <text x="200" y="134" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#ffcc00">60</text>`,
  shades: `
    <rect x="129" y="182" width="56" height="40" rx="16" fill="#111" stroke="#000" stroke-width="3"/>
    <rect x="195" y="182" width="56" height="40" rx="16" fill="#111" stroke="#000" stroke-width="3"/>
    <path d="M140,190 L156,190" stroke="#fff" stroke-width="3" opacity="0.6" stroke-linecap="round"/>
    <path d="M206,190 L222,190" stroke="#fff" stroke-width="3" opacity="0.6" stroke-linecap="round"/>`,
};

// ---- things around the head (box coordinates, head centre 190,220) ----
const PROPS = {
  wrench: `
    <g transform="translate(318 168) rotate(-28)">
      <rect x="-9" y="0" width="18" height="118" rx="9" fill="#b8bec7" stroke="#5f6670" stroke-width="2.5"/>
      <g transform="translate(0 -18) rotate(-53)">
        <circle r="20" fill="none" stroke="#5f6670" stroke-width="19" stroke-dasharray="100 25.7"/>
        <circle r="20" fill="none" stroke="#b8bec7" stroke-width="14" stroke-dasharray="100 25.7"/>
      </g>
      <rect x="-19" y="58" width="38" height="44" rx="14" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>
      <path d="M-19,72 L19,72 M-19,86 L19,86" stroke="${LINE}" stroke-width="1.5"/>
    </g>`,
  calendar: `
    <g transform="translate(322 212) rotate(8)">
      <rect x="-40" y="-58" width="80" height="92" rx="8" fill="#fff" stroke="#888" stroke-width="2.5"/>
      <path d="M-40,-50 A8,8 0 0,1 -32,-58 L32,-58 A8,8 0 0,1 40,-50 L40,-32 L-40,-32 Z" fill="#e21b3c"/>
      <circle cx="-18" cy="-58" r="5" fill="#555"/><circle cx="18" cy="-58" r="5" fill="#555"/>
      <text x="0" y="-38" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="#fff">כסלו</text>
      <text x="0" y="12" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="900" fill="#222">כ״ב</text>
      ${holdingHand(26)}
    </g>`,
  hearts: heart(58, 120, 1.2) + heart(330, 102, 1.0) + heart(338, 210, 0.7) + heart(40, 230, 0.6),
  lollipop: `
    <g transform="translate(322 196) rotate(12)">
      <rect x="-3" y="-4" width="6" height="86" rx="3" fill="#f3f3f3" stroke="#aaa" stroke-width="1.5"/>
      <circle cx="0" cy="-18" r="30" fill="#ff6fb5" stroke="#c2185b" stroke-width="2.5"/>
      <path d="M0,-18 m-20,0 a20,20 0 1,0 40,0 a14,14 0 1,0 -28,0 a8,8 0 1,0 16,0" stroke="#fff" stroke-width="4" fill="none"/>
      ${holdingHand(48)}
    </g>`,
  spoon: `
    <g transform="translate(324 194) rotate(16)">
      <rect x="-5" y="-8" width="10" height="110" rx="5" fill="#c68a4c" stroke="#8a5a2b" stroke-width="2"/>
      <ellipse cx="0" cy="-30" rx="19" ry="27" fill="#d9a066" stroke="#8a5a2b" stroke-width="2.5"/>
      ${holdingHand(56)}
    </g>
    <g fill="#fff" stroke="#e21b3c" stroke-width="2"><circle cx="58" cy="118" r="26"/></g>
    <text x="58" y="131" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="900" fill="#e21b3c">?</text>`,
  bird: `<path d="M282,112 Q296,96 310,112 Q324,96 338,112" stroke="#333" stroke-width="5" stroke-linecap="round" fill="none"/>
         <path d="M300,152 Q309,142 318,152 Q327,142 336,152" stroke="#333" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  mic: `
    <g transform="translate(320 236) rotate(-24)">
      <rect x="-9" y="0" width="18" height="74" rx="8" fill="#333" stroke="#111" stroke-width="2"/>
      <circle cx="0" cy="-14" r="20" fill="#b8bec7" stroke="#555" stroke-width="2.5"/>
      <path d="M-14,-22 L14,-22 M-17,-12 L17,-12 M-14,-2 L14,-2" stroke="#777" stroke-width="1.5"/>
      ${holdingHand(28)}
    </g>
    <text x="54" y="150" font-size="44" font-weight="900" fill="#ffcc00">♪</text>
    <text x="330" y="118" font-size="36" font-weight="900" fill="#ffcc00">♫</text>`,
  passport: `
    <g transform="translate(322 208) rotate(10)">
      <rect x="-31" y="-48" width="62" height="86" rx="6" fill="#1f3a6e" stroke="#0f2347" stroke-width="2.5"/>
      <circle cx="0" cy="-12" r="15" fill="none" stroke="#d4af37" stroke-width="3"/>
      <path d="M-15,-12 L15,-12 M0,-27 L0,3" stroke="#d4af37" stroke-width="2"/>
      <text x="0" y="22" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="700" fill="#d4af37">PASSPORT</text>
      ${holdingHand(30)}
    </g>`,
  pin: `
    <circle cx="276" cy="176" r="5" fill="#fff" opacity="0.9"/><circle cx="292" cy="158" r="7" fill="#fff" opacity="0.9"/>
    <g transform="translate(326 120)">
      <path d="M0,-34 C-22,-34 -28,-12 -21,0 L0,34 L21,0 C28,-12 22,-34 0,-34 Z" fill="#e21b3c" stroke="#9b0f22" stroke-width="2.5"/>
      <circle cx="0" cy="-12" r="9" fill="#fff"/>
    </g>`,
  snow: flake(48, 110, 12) + flake(336, 96, 14) + flake(352, 200, 9) + flake(30, 220, 8) + flake(300, 260, 7),
  curse: `
    <path d="M276,84 L362,84 Q372,84 372,94 L372,132 Q372,142 362,142 L304,142 L288,160 L292,142 L276,142 Q266,142 266,132 L266,94 Q266,84 276,84 Z"
          fill="#fff" stroke="#333" stroke-width="3" stroke-linejoin="round"/>
    <text x="319" y="124" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="900" fill="#e21b3c">#@!</text>`,
  phone: `
    <g transform="translate(320 212) rotate(12)">
      <rect x="-26" y="-50" width="52" height="94" rx="9" fill="#222" stroke="#000" stroke-width="2"/>
      <rect x="-21" y="-42" width="42" height="74" rx="4" fill="#e7ffdb"/>
      <rect x="-16" y="-34" width="30" height="14" rx="6" fill="#25d366"/>
      <text x="-1" y="-22" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="900" fill="#fff">...</text>
      ${holdingHand(24)}
    </g>
    <path d="M38,92 L118,92 Q130,92 130,104 L130,132 Q130,144 118,144 L60,144 L44,160 L48,144 L38,144 Q26,144 26,132 L26,104 Q26,92 38,92 Z"
          fill="#25d366" stroke="#128c4a" stroke-width="2.5" stroke-linejoin="round"/>
    <text x="78" y="128" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="900" fill="#fff">...</text>`,
  flag: `
    <g transform="translate(306 262) rotate(-8)">
      <rect x="-3" y="-178" width="7" height="190" rx="3" fill="#8a5a2b"/>
      <path d="M4,-178 L62,-156 L4,-134 Z" fill="#ffcc00" stroke="#c99700" stroke-width="2.5" stroke-linejoin="round"/>
      ${holdingHand(-8)}
    </g>`,
};

function peek({ hats = [], props = [], eyes, mouth, brows, grips = [52] }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 70 380 250" width="380" height="250">
  <defs><radialGradient id="skin" cx="0.45" cy="0.35" r="0.75"><stop offset="0" stop-color="#d9a57f"/><stop offset="1" stop-color="#bf8764"/></radialGradient></defs>
  <g transform="translate(0 22)">${head({ eyes, mouth, brows })}${hats.map((h) => HATS[h]).join('')}</g>
  ${props.map((p) => PROPS[p]).join('')}
  ${grips.map(grip).join('')}
</svg>`;
}

const TWO = [52, 262];
const ALL = {
  'q01-date':     { props: ['calendar'], eyes: 'smile', mouth: 'grin' },
  'q02-wedding':  { props: ['hearts'], eyes: 'hearts', mouth: 'grin', grips: TWO },
  'q03-kid':      { hats: ['propeller'], props: ['lollipop'], eyes: 'open', mouth: 'grin' },
  'q04-baby':     { hats: ['bonnet'], eyes: 'open', mouth: 'pacifier', brows: 'raised', grips: TWO },
  'q05-chef':     { hats: ['chef'], props: ['spoon'], eyes: 'open', mouth: 'oh', brows: 'raised' },
  'q06-fix':      { hats: ['hardhat'], props: ['wrench'], eyes: 'wink', mouth: 'grin' },
  'q07-scared':   { hats: ['poop'], props: ['bird'], eyes: 'scared', mouth: 'oh', brows: 'raised', grips: TWO },
  'q08-army':     { hats: ['beret', 'salute'], eyes: 'smile', mouth: 'smirk' },
  'q09-music':    { hats: ['headphones'], props: ['mic'], eyes: 'smile', mouth: 'oh' },
  'q10-passport': { props: ['passport'], eyes: 'wink', mouth: 'grin' },
  'q11-pin':      { props: ['pin'], eyes: 'smile', mouth: 'smirk', brows: 'raised', grips: TWO },
  'q12-snow':     { hats: ['beanie'], props: ['snow'], eyes: 'scared', mouth: 'oh', grips: TWO },
  'q13-curse':    { props: ['curse'], eyes: 'open', mouth: 'smirk', brows: 'angry', grips: TWO },
  'q14-phone':    { props: ['phone'], eyes: 'smile', mouth: 'grin' },
  'q15-trip':     { hats: ['cap', 'shades'], props: ['flag'], mouth: 'grin' },
};

const OUT = path.join(__dirname, '..', 'assets', 'peek');
fs.mkdirSync(OUT, { recursive: true });
for (const [name, cfg] of Object.entries(ALL)) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), peek(cfg));
}
// contact sheet to eyeball them all at once
fs.writeFileSync(path.join(OUT, 'sheet.html'), `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#46178f;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:6px">
${Object.keys(ALL).map((n) => `<div style="background:#5a27a8;border-radius:8px;color:#fff;font:12px Arial;text-align:center"><img src="${n}.svg" style="width:100%">${n}</div>`).join('')}</body>`);
console.log('wrote', Object.keys(ALL).length, 'peeks + sheet.html');
