// Illustrated header for a site, chosen by its setting.
let sceneNo = 0;
function scene(kind) {
  const id = 'sky' + ++sceneNo; // unique, so a hidden page's gradient is never reused
  const P = {
    coast: ['#8fcfe6', '#f6e3b8', '#2f8fb0', '#4f8f57', '#3c7547'], hills: ['#9ccbe0', '#f3dcc0', '#7f9aa8', '#5d8a55', '#44703f'],
    forest: ['#a7d3d6', '#f4e6bf', '#6f9c86', '#3f7a52', '#2e5f40'], lake: ['#94cbe4', '#fbe2c2', '#3f93b5', '#6c9c56', '#4d7c42'],
    farm: ['#a5d3ea', '#fbeabf', '#c3b25a', '#86a84f', '#5f873f'],
  }[kind] || ['#a5d3ea', '#fbeabf', '#8aa86a', '#86a84f', '#5f873f'];
  const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0h6v-14h-6z" fill="#5a3a22"/><path d="M0-78 24-34H13L30-10H-30l17-24h-11z" fill="${P[4]}"/><path d="M0-78 24-34H13L30-10H4z" fill="#0002"/></g>`;
  const far = {
    coast: `<path d="M0 210h1200v120H0z" fill="${P[2]}"/><path d="M0 250q80-9 160 0t160 0 160 0 160 0" fill="none" stroke="#fff8" stroke-width="3"/><path d="M1200 120c-150 6-190 40-300 50-60 6-70 50-120 90h420z" fill="#d9c39a"/><path d="M1200 120c-150 6-190 40-300 50l-20 14c110-6 190-30 320-30z" fill="${P[3]}"/>`,
    hills: `<path d="M0 250C140 120 210 70 300 90s150 120 260 90 190-140 300-120 200 130 340 110v160H0z" fill="${P[2]}"/><path d="M300 90c90 20 150 120 260 90l-60 90H380z" fill="#0001"/><path d="M0 280c200-90 380-60 560-30s420-60 640-20v100H0z" fill="#6f957a"/>`,
    forest: `<path d="M0 230c260-70 480-40 700-50s380-20 500 10v150H0z" fill="${P[2]}"/>` + Array.from({ length: 24 }, (_, i) => tree(i * 52 + 6, 290 + (i % 3) * 8, 1.2 + (i % 4) * .18)).join(''),
    lake: `<path d="M0 220c200-110 420-60 600-80s380-70 600 10v100H0z" fill="#7d9f82"/><path d="M0 232h1200v90H0z" fill="${P[2]}"/><path d="M120 262h240M520 280h300M880 256h180" stroke="#fff7" stroke-width="4"/>`,
    farm: `<path d="M0 230c300-70 500-10 700-30s350-50 500-20v150H0z" fill="${P[2]}"/><path d="M820 226v-46l40-28 40 28v46z" fill="#a4492d"/><path d="M860 152l40 28v46h-40z" fill="#7e3520"/>`,
  };
  return `<svg class="scene" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${P[0]}"/><stop offset=".75" stop-color="${P[1]}"/></linearGradient></defs>
<path fill="url(#${id})" d="M0 0h1200v420H0z"/><circle cx="250" cy="95" r="38" fill="#fff6d8"/><path d="M640 84c10-26 48-26 58-4 26-8 44 8 42 24H610c-2-14 14-24 30-20z" fill="#fffc"/>${far[kind] || far.farm}
<path d="M0 310c260-40 520-26 760-14s320-6 440-16v140H0z" fill="${P[3]}"/><path d="M0 372c300-24 700-20 1200-8v56H0z" fill="${P[4]}"/>${tree(90, 345, 1.6)}${tree(150, 360, 1.15)}${tree(1110, 350, 1.7)}
<ellipse cx="640" cy="366" rx="215" ry="11" fill="#0003"/><path d="M455 350V236q0-20 20-20h230c36 0 52 26 66 56 34 6 46 16 46 40v38z" fill="#fff"/><path d="M455 300h362q0 6 0 12v38H455z" fill="#7a3b1a"/><path d="M455 300h340l8 12H455z" fill="#f2b632"/><path d="M712 232c22 4 34 20 44 40h-44z" fill="#2b4a5a"/><path d="M485 238h60v36h-60zM565 238h50v36h-50z" fill="#2b4a5a"/><path d="M485 238h34l-22 36h-12z" fill="#fff3"/><path d="M640 236h44v106h-44z" fill="#eee5d8" stroke="#c9bda9" stroke-width="2"/><path d="M455 234h-86l-14 14h100z" fill="#f2b632"/><path d="M360 248v104" stroke="#6b5a48" stroke-width="4"/>
<g><circle cx="520" cy="350" r="25" fill="#26211d"/><circle cx="520" cy="350" r="11" fill="#cfc8bd"/><circle cx="752" cy="350" r="25" fill="#26211d"/><circle cx="752" cy="350" r="11" fill="#cfc8bd"/></g><path d="M392 352l6-34h30l6 34M388 326h50" stroke="#6b3a1c" stroke-width="5" fill="none"/></svg>`;
}
