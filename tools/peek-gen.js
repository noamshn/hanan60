// Generates the "Hanan peeks in" SVGs, one per question.
// Every peek SVG is drawn with the EDGE AT THE BOTTOM: fingers grip the bottom edge and the host page
// rotates / places it against any edge (answers, question card, screen side...).
// Usage: node tools/peek-gen.js   -> writes assets/peek/*.svg
const fs = require('fs');
const path = require('path');

const SKIN = '#c99270', SKIN_D = '#c48a66', LINE = '#8a5a40';

// ---- face parts (coordinates of the big avatar: head centre 190,198) ----
const EYES = {
  smile: `<path d="M146,203 Q157,193 168,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>
          <path d="M212,203 Q223,193 234,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  open: `<circle cx="157" cy="201" r="6" fill="#2d2520"/><circle cx="223" cy="201" r="6" fill="#2d2520"/>
         <circle cx="159" cy="199" r="2" fill="#fff"/><circle cx="225" cy="199" r="2" fill="#fff"/>`,
  wink: `<circle cx="157" cy="201" r="6" fill="#2d2520"/><circle cx="159" cy="199" r="2" fill="#fff"/>
         <path d="M212,203 Q223,193 234,203" stroke="#2d2520" stroke-width="4" stroke-linecap="round" fill="none"/>`,
};
const MOUTH = {
  grin: `<path d="M152,256 Q190,306 228,256 Q190,264 152,256 Z" fill="#7a2e2a" stroke="#5a1f1c" stroke-width="2" stroke-linejoin="round"/>
         <path d="M157,258 Q190,265 223,258 Q219,272 190,274 Q161,272 157,258 Z" fill="#fff"/>`,
  smirk: `<path d="M160,262 Q192,284 224,256" stroke="#5a1f1c" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  oh: `<ellipse cx="190" cy="268" rx="15" ry="19" fill="#7a2e2a" stroke="#5a1f1c" stroke-width="2"/>`,
};

function head({ eyes = 'smile', mouth = 'grin', hair = true } = {}) {
  return `
  <ellipse cx="113" cy="208" rx="14" ry="22" fill="${SKIN_D}" stroke="${LINE}" stroke-width="2"/>
  <ellipse cx="267" cy="208" rx="14" ry="22" fill="${SKIN_D}" stroke="${LINE}" stroke-width="2"/>
  <ellipse cx="190" cy="198" rx="78" ry="96" fill="url(#skin)" stroke="${LINE}" stroke-width="2.5"/>
  <ellipse cx="168" cy="130" rx="26" ry="12" fill="#fff" opacity="0.25" transform="rotate(-18 168 130)"/>
  ${hair ? `<path d="M114,214 C108,170 122,138 146,126 C140,142 128,160 126,214 Z" fill="#5d5853"/>
  <path d="M266,214 C272,170 258,138 234,126 C240,142 252,160 254,214 Z" fill="#5d5853"/>` : ''}
  <path d="M140,172 Q158,163 176,170" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>
  <path d="M204,170 Q222,163 240,172" stroke="#4a4540" stroke-width="5" stroke-linecap="round" fill="none"/>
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

// Fingers curled over the bottom edge (the edge is the bottom of the 380x250 box (y 70..320)).
function grip(x) {
  return [0, 17, 34, 51].map((d, i) =>
    `<rect x="${x + d}" y="${288 + (i === 0 || i === 3 ? 6 : 0)}" width="16" height="44" rx="8" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>`).join('');
}

// ---- outfits / props ----
const HATS = {
  hardhat: `
    <path d="M106,172 C106,66 274,66 274,172 Z" fill="#ffcc00" stroke="#c99700" stroke-width="3"/>
    <path d="M190,74 L190,170" stroke="#e0b000" stroke-width="10" stroke-linecap="round"/>
    <rect x="90" y="160" width="200" height="18" rx="9" fill="#ffd633" stroke="#c99700" stroke-width="3"/>`,
};

const PROPS = {
  // a wrench held up beside the head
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
};

function peek({ hat, prop, eyes, mouth, grips = [52] }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 70 380 250" width="380" height="250">
  <defs><radialGradient id="skin" cx="0.45" cy="0.35" r="0.75"><stop offset="0" stop-color="#d9a57f"/><stop offset="1" stop-color="#bf8764"/></radialGradient></defs>
  <g transform="translate(0 22)">${head({ eyes, mouth })}${hat ? HATS[hat] : ''}</g>
  ${prop ? PROPS[prop] : ''}
  ${grips.map(grip).join('')}
</svg>`;
}

const OUT = path.join(__dirname, '..', 'assets', 'peek');
fs.mkdirSync(OUT, { recursive: true });
const ALL = {
  'q06-fix': { hat: 'hardhat', prop: 'wrench', eyes: 'wink', mouth: 'grin', grips: [52] },
};
for (const [name, cfg] of Object.entries(ALL)) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), peek(cfg));
  console.log('wrote', name);
}
