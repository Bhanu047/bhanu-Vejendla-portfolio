/* Visual explainers: small step-by-step SVG animations, one per blog post and one per project.
   Each explainer is a list of steps with a caption; the SVG moves between states with CSS transitions
   (transform and opacity only). Card mode loops while on screen; hero mode has Play/Pause, Replay and
   step buttons. With reduced motion, the final state is shown and the steps are listed. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const X = {};

  /* ---------- markup helpers (viewBox units) ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (k, x, y, s, cls = '', a = '') => `<text${k ? ` data-k="${k}"` : ''} x="${x}" y="${y}" class="${cls}"${a ? ` text-anchor="${a}"` : ''}>${esc(s)}</text>`;
  const R = (x, y, w, h, cls = 'fr', r = 7) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const G = (k, inner, cls = '') => `<g data-k="${k}"${cls ? ` class="${cls}"` : ''}>${inner}</g>`;
  const chips = (x, y, n, cls, w = 11, gap = 4) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * (w + gap)}" y="${y}" width="${w}" height="8" rx="2" class="${cls}"/>`).join('');
  const arrow = (x1, y1, x2, y2, cls = 'ln') => `<path d="M${x1} ${y1} L${x2} ${y2}" class="${cls}" marker-end="url(#bxa)"/>`;
  const DEFS = '<defs><marker id="bxa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8 z" class="ah"/></marker>'
    + '<linearGradient id="bxgf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#28354f"/><stop offset="1" stop-color="#161e31"/></linearGradient>'
    + '<linearGradient id="bxgc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b2740"/><stop offset=".55" stop-color="#2d3e62"/><stop offset="1" stop-color="#18223a"/></linearGradient>'
    + '<linearGradient id="bxgk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#c9862a"/></linearGradient>'
    + '<filter id="bxsh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#000" flood-opacity=".45"/></filter></defs>';
  // illustrated objects: document with a folded corner and a type badge, folder, database cylinder, avatar, glasses, castle, interlocking block, padlock, check badge, table icon
  const DOC = (x, y, ext, c = 'c0') => `<g filter="url(#bxsh)"><path d="M${x} ${y} h24 l10 10 v32 h-34 z" class="ic"/><path d="M${x + 24} ${y} v10 h10" class="icl"/>${[16, 22].map(dy => `<path d="M${x + 6} ${y + dy} h20" class="icl"/>`).join('')}<rect x="${x - 5}" y="${y + 27}" width="32" height="12" rx="3" class="${c}"/><text x="${x + 11}" y="${y + 36.5}" class="bdg" text-anchor="middle">${ext}</text></g>`;
  const PAGE = (x, y, w, h, cls = 'ic') => `<path d="M${x} ${y} h${w - 14} l14 14 v${h - 14} h${-w} z" class="${cls}" filter="url(#bxsh)"/><path d="M${x + w - 14} ${y} v14 h14" class="icl"/>`;
  const FLD = (x, y, w, h, cls) => `<path d="M${x} ${y + 8} a5 5 0 0 1 5 -5 h${w * .3} l6 6 h${w * .7 - 16} a5 5 0 0 1 5 5 v${h - 19} a5 5 0 0 1 -5 5 h${-(w - 10)} a5 5 0 0 1 -5 -5 z" class="${cls}" filter="url(#bxsh)"/>`;
  const CYL = (x, y, w, h, top = 'ic') => { const rx = w / 2, ry = Math.min(8, w * .12); return `<g filter="url(#bxsh)"><path d="M${x} ${y + ry} v${h - 2 * ry} a${rx} ${ry} 0 0 0 ${w} 0 v${-(h - 2 * ry)}" class="icc"/><path d="M${x} ${y + h * .5} a${rx} ${ry} 0 0 0 ${w} 0" class="icl"/><ellipse cx="${x + rx}" cy="${y + ry}" rx="${rx}" ry="${ry}" class="${top}"/></g>`; };
  const AV = (cx, cy, r = 13, c = '#5ad7ff') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(90,215,255,.12)" stroke="${c}" stroke-opacity=".55"/><circle cx="${cx}" cy="${cy - r * .2}" r="${r * .33}" fill="${c}"/><path d="M${cx - r * .58} ${cy + r * .64} q${r * .58} ${-r * .8} ${r * 1.16} 0" fill="${c}"/>`;
  const GLS = (x, y, w) => { const lw = w * .43, lh = w * .3, r = lh * .42; return `<g filter="url(#bxsh)"><rect x="${x}" y="${y}" width="${lw}" height="${lh}" rx="${r}" class="lens"/><rect x="${x + w - lw}" y="${y}" width="${lw}" height="${lh}" rx="${r}" class="lens"/><path d="M${x + lw} ${y + lh * .3} q${(w - 2 * lw) / 2} ${-lh * .2} ${w - 2 * lw} 0" class="frm"/><path d="M${x} ${y + lh * .22} l${-w * .07} ${-lh * .12}" class="frm"/><path d="M${x + w} ${y + lh * .22} l${w * .07} ${-lh * .12}" class="frm"/></g>`; };
  const CASTLE = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" filter="url(#bxsh)"><path d="M0 24 V9 H4 V12 H7 V9 H11 V4 L13 1 L15 4 V9 H19 V12 H22 V9 H26 V24 Z" fill="url(#bxgk)"/><path d="M11 24 v-6 a2 2 0 0 1 4 0 v6 z" fill="#3a2508"/><path d="M8 -1 l2 -4 l3 3 l3 -3 l2 4 z" fill="#ffd27a"/></g>`;
  const BLK = (x, y, w, h, cls, tab, notch, r = 8) => { const cy = h / 2; let d = `M${x + r} ${y} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r}`; d += tab ? ` v${cy - r - 7} a7 7 0 0 1 0 14 v${h - cy - r - 7}` : ` v${h - 2 * r}`; d += ` a${r} ${r} 0 0 1 ${-r} ${r} h${-(w - 2 * r)} a${r} ${r} 0 0 1 ${-r} ${-r}`; d += notch ? ` v${-(h - cy - r - 7)} a7 7 0 0 0 0 -14 v${-(cy - r - 7)}` : ` v${-(h - 2 * r)}`; return `<path d="${d} a${r} ${r} 0 0 1 ${r} ${-r} z" class="${cls}" filter="url(#bxsh)"/>`; };
  const LOCK = (x, y, c = '#4ade80') => `<path d="M${x + 3} ${y + 8} v-3 a5 5 0 0 1 10 0 v3" fill="none" stroke="${c}" stroke-width="1.8"/><rect x="${x}" y="${y + 8}" width="16" height="12" rx="2.5" fill="${c}"/><circle cx="${x + 8}" cy="${y + 14}" r="1.6" fill="#07101e"/>`;
  const CHK = (cx, cy, r = 8) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#4ade80"/><path d="M${cx - r * .42} ${cy} l${r * .3} ${r * .3} l${r * .55} ${-r * .6}" stroke="#07101e" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const TBL = (x, y, c = '#5ad7ff') => `<rect x="${x}" y="${y}" width="14" height="12" rx="2" fill="none" stroke="${c}" stroke-width="1.2"/><path d="M${x} ${y + 4} h14 M${x} ${y + 8} h14 M${x + 5} ${y + 4} v8" stroke="${c}" stroke-width="1" opacity=".8"/>`;
  const BOLT = (x, y, c = '#ffb547') => `<path d="M${x + 7} ${y} l-7 11 h6 l-3 9 l10 -13 h-6 l3 -7 z" fill="${c}"/>`;
  const NUM = (cx, cy, n, c = '#5ad7ff') => `<circle cx="${cx}" cy="${cy}" r="7.5" fill="#0b1220" stroke="${c}" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.6}" text-anchor="middle" style="font-size:9.5px;font-weight:600;fill:${c}">${n}</text>`;
  const ENV = (x, y, c = '#ffb547') => `<rect x="${x}" y="${y}" width="16" height="11" rx="2" fill="none" stroke="${c}" stroke-width="1.3"/><path d="M${x + 1} ${y + 1} l7 5.5 l7 -5.5" fill="none" stroke="${c}" stroke-width="1.3"/>`;
  const CLK = (cx, cy, r = 7, c = '#ffb547') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0b1220" stroke="${c}" stroke-width="1.4"/><path d="M${cx} ${cy} v${-r * .6} M${cx} ${cy} l${r * .45} ${r * .3}" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`;
  const BELL = (cx, cy, c = '#ffb547') => `<path d="M${cx - 7} ${cy + 4} h14 l-2.2 -3 v-4.5 a4.8 4.8 0 0 0 -9.6 0 v4.5 z" fill="${c}"/><circle cx="${cx}" cy="${cy + 6.5}" r="1.8" fill="${c}"/>`;
  const STK = (x, y, c = '#5ad7ff') => [0, 1, 2].map(i => `<rect x="${x}" y="${y + i * 9}" width="26" height="7" rx="2" class="icc"/><circle cx="${x + 21}" cy="${y + 3.5 + i * 9}" r="1.4" fill="${c}"/>`).join('');
  const STAR = (cx, cy, r = 7, c = '#ffb547') => `<path d="M${cx} ${cy - r} L${cx + r * .28} ${cy - r * .28} L${cx + r} ${cy} L${cx + r * .28} ${cy + r * .28} L${cx} ${cy + r} L${cx - r * .28} ${cy + r * .28} L${cx - r} ${cy} L${cx - r * .28} ${cy - r * .28} Z" fill="${c}"/>`;

  /* ---------- styles (own colours so it works on the home page and post pages) ---------- */
  const CSS = `
.bx{--bx-a:#5ad7ff;--bx-ok:#4ade80;--bx-bad:#ff6b6b;--bx-warn:#ffb547;--bx-v:#8f8cff;--bx-t:#d7deea;--bx-d:#8a93a6;--bx-l:#2a3550;position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.bx svg{display:block;width:100%;height:auto;overflow:visible;font-family:"Geist Mono",ui-monospace,monospace}
.bx svg [data-k]{transition:opacity .5s ease,transform .85s cubic-bezier(.2,.7,.1,1);transform-box:view-box}
.bx.instant svg [data-k],.bx.instant svg [data-k] *{transition:none!important}
.bx svg .fr{fill:rgba(255,255,255,.025);stroke:var(--bx-l);stroke-width:1}
.bx svg .fr2{fill:rgba(90,215,255,.06);stroke:rgba(90,215,255,.45);stroke-width:1}
.bx svg .frb{fill:rgba(255,107,107,.08);stroke:rgba(255,107,107,.6);stroke-width:1}
.bx svg .frg{fill:rgba(74,222,128,.08);stroke:rgba(74,222,128,.6);stroke-width:1}
.bx svg .frw{fill:rgba(255,181,71,.08);stroke:rgba(255,181,71,.6);stroke-width:1}
.bx svg text{fill:var(--bx-t);font-size:11.5px}
.bx svg .lb{fill:var(--bx-d);font-size:10.5px}
.bx svg .hd{font-size:10.5px;letter-spacing:.06em;font-weight:500}
.bx svg .big{font-size:16px;font-weight:600;font-family:Geist,system-ui,sans-serif}
.bx svg .a{fill:var(--bx-a)}.bx svg .ok{fill:var(--bx-ok)}.bx svg .bad{fill:var(--bx-bad)}.bx svg .warn{fill:var(--bx-warn)}.bx svg .v{fill:var(--bx-v)}.bx svg .dim{fill:var(--bx-d)}
.bx svg .cn{fill:#4a5672}.bx svg .c0{fill:#5ad7ff}.bx svg .c1{fill:#8f8cff}.bx svg .c2{fill:#ffb547}.bx svg .cg{fill:#4ade80}.bx svg .cr{fill:#ff6b6b}.bx svg .lvB{fill:#c8763a}.bx svg .lvS{fill:#b9c4d6}.bx svg .lvG{fill:#f2c14e}.bx svg rect.cr{fill:#ff6b6b}.bx svg .Lb .icc,.bx svg .Lb .ic{stroke:#c8763a;stroke-width:1.5}.bx svg .Ls .icc,.bx svg .Ls .ic{stroke:#b9c4d6;stroke-width:1.5}.bx svg .Lg .icc,.bx svg .Lg .ic{stroke:#f2c14e;stroke-width:1.5}
.bx svg .ln{stroke:#3a4a6a;stroke-width:1.4;fill:none}.bx svg .lna{stroke:var(--bx-a);stroke-width:1.6;fill:none}.bx svg .lnb{stroke:var(--bx-bad);stroke-width:1.6;fill:none}.bx svg .lng{stroke:var(--bx-ok);stroke-width:1.6;fill:none}.bx svg .lnw{stroke:var(--bx-warn);stroke-width:1.6;fill:none}
.bx svg .dash{stroke-dasharray:4 4}.bx svg .ah{fill:#5a6b8c}
.bx svg .ic{fill:url(#bxgf);stroke:#40527a;stroke-width:1}.bx svg .icc{fill:url(#bxgc);stroke:#40527a;stroke-width:1}.bx svg .icl{fill:none;stroke:#5b6e96;stroke-width:1.1;stroke-linecap:round}.bx svg .bdg{font:600 9.5px "Geist Mono",monospace;fill:#07101e}
.bx svg .fdg{fill:rgba(74,222,128,.08);stroke:rgba(74,222,128,.6)}.bx svg .fdb{fill:rgba(255,107,107,.08);stroke:rgba(255,107,107,.6)}.bx svg .bkb{fill:url(#bxgf);stroke:#4a6190;stroke-width:1.1}.bx svg .bkg{fill:rgba(74,222,128,.08);stroke:rgba(74,222,128,.6);stroke-width:1.1}
.bx svg .lens{fill:rgba(14,22,38,.92);stroke:#7a8db4;stroke-width:2.4}.bx svg .frm{fill:none;stroke:#7a8db4;stroke-width:2.4;stroke-linecap:round}.bx svg .hud{fill:#8affc1}.bx svg .tb{fill:#e0915a}.bx svg .ts{fill:#c9d3e3}.bx svg .tg{fill:#f2c14e}
.bx svg .hx{display:none}.bx-hero svg .hx{display:inline}
.bx svg .pop{animation:bxpop 1s ease}
@keyframes bxpop{0%{opacity:1}30%{opacity:.25}60%{opacity:1}80%{opacity:.5}100%{opacity:1}}
.bx-cap{display:flex;align-items:flex-start;gap:9px;margin:0;min-height:2.6em;font:500 13px/1.45 Geist,system-ui,sans-serif;color:var(--bx-t)}
.bx-cap b{flex:none;display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:7px;background:rgba(90,215,255,.12);color:var(--bx-a);font:600 11.5px "Geist Mono",monospace}
.bx-cap span{transition:opacity .3s}
.bx-card .bx-cap{font-size:12.5px;min-height:3em}
.bx-ctl{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.bx-ctl button{font:500 12.5px Geist,system-ui,sans-serif;color:var(--bx-t);background:rgba(255,255,255,.04);border:1px solid var(--bx-l);border-radius:9px;padding:7px 12px;cursor:pointer}
.bx-ctl button:hover{border-color:#3d4c6e}.bx-ctl button:focus-visible{outline:2px solid var(--bx-a);outline-offset:2px}
.bx-steps{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.bx-steps button{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;font:400 13px/1.45 Geist,system-ui,sans-serif;color:var(--bx-d);background:none;border:1px solid transparent;border-radius:9px;padding:6px 8px;cursor:pointer}
.bx-steps button i{flex:none;font:600 11px "Geist Mono",monospace;font-style:normal;color:var(--bx-d);min-width:20px;height:20px;display:inline-grid;place-items:center;border-radius:6px;border:1px solid var(--bx-l)}
.bx-steps button[aria-current="step"]{color:var(--bx-t);border-color:var(--bx-l);background:rgba(255,255,255,.03)}
.bx-steps button[aria-current="step"] i{color:var(--bx-a);border-color:rgba(90,215,255,.5)}
.bx-steps button:focus-visible{outline:2px solid var(--bx-a);outline-offset:1px}
.bx-svgwrap{position:relative;min-width:0;transition:opacity .4s}.bx.fade .bx-svgwrap{opacity:0}
.bx-scroll{min-width:0}.bx-track{display:none}
/* phones: the diagram keeps a readable minimum width and scrolls sideways inside its frame; the caption stays put.
   Edge fades and a thin position bar show there is more; each step pans to what changed until the visitor scrolls. */
@media (max-width:599px){
.bx svg{min-width:var(--bx-minw,440px)}
.bx-scroll{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:none}
.bx-scroll::-webkit-scrollbar{display:none}
.bx-svgwrap[data-ov="r"] .bx-scroll{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent)}
.bx-svgwrap[data-ov="l"] .bx-scroll{-webkit-mask-image:linear-gradient(90deg,transparent,#000 30px);mask-image:linear-gradient(90deg,transparent,#000 30px)}
.bx-svgwrap[data-ov="lr"] .bx-scroll{-webkit-mask-image:linear-gradient(90deg,transparent,#000 30px,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(90deg,transparent,#000 30px,#000 calc(100% - 30px),transparent)}
.bx-svgwrap[data-ov] .bx-track{display:block;position:relative;height:3px;margin:8px auto 0;width:min(46%,140px);border-radius:3px;background:rgba(138,147,166,.18);overflow:hidden}
.bx-thumb{position:absolute;left:0;top:0;height:100%;border-radius:3px;background:rgba(90,215,255,.6)}
}
@media (prefers-reduced-motion:reduce){.bx svg [data-k],.bx svg .pop{transition:none!important;animation:none!important}}
`;
  const addCSS = () => { if (document.getElementById('bx-css')) return; const s = document.createElement('style'); s.id = 'bx-css'; s.textContent = CSS; document.head.appendChild(s); };

  /* =====================================================================
     BLOG EXPLAINERS
     ===================================================================== */

  // 1. Exactly-once is won in the sink
  X['replay-safe-streaming'] = {
    label: 'Two ways to write micro-batches. Overwriting one date folder keeps only the last batch; one folder per batch keeps every batch, and a replay rewrites only its own folder.',
    svg: () => {
      const batch = (k, cls) => G(k, chips(0, 0, 3, cls));
      let s = DEFS;
      s += T('', 10, 16, 'BEFORE · every batch overwrites event_date=today/', 'hd bad');
      s += FLD(118, 24, 168, 68, 'ic') + T('', 128, 46, 'event_date=today/', 'lb');
      ['c0', 'c1', 'c2'].forEach((c, i) => { s += batch('o' + i, c).replace('<g ', `<g transform="translate(150 62)" `); });
      s += T('', 10, 60, 'batch', 'lb') + T('bn', 10, 76, '–', 'big');
      s += T('', 292, 50, 'rows in', 'lb') + T('in1', 292, 68, '0', 'big') + T('', 350, 50, 'on disk', 'lb') + T('d1', 350, 68, '0', 'big');
      s += T('', 10, 120, 'AFTER · one folder per batch: batch=<id>/', 'hd ok');
      [0, 1, 2].forEach(i => { s += G('f' + i, FLD(118 + i * 58, 128, 54, 66, 'ic') + T('', 145 + i * 58, 150, `batch=${i}`, 'lb', 'middle')); });
      ['c0', 'c1', 'c2'].forEach((c, i) => { s += G('a' + i, chips(0, 0, 3, c, 9, 3)).replace('<g ', `<g transform="translate(${125 + i * 58} 166)" `); });
      s += T('', 292, 152, 'rows in', 'lb') + T('in2', 292, 170, '0', 'big') + T('', 350, 152, 'on disk', 'lb') + T('d2', 350, 170, '0', 'big');
      s += G('crash', T('', 10, 160, '⚡ crash', 'warn') + T('', 10, 176, 'replay batch 2', 'lb'));
      s += T('real', 10, 212, 'The real job: 3,091 rows in, 926 left on disk.', 'lb hx');
      return s;
    },
    h: 218,
    init: S => { ['o0', 'o1', 'o2', 'a0', 'a1', 'a2'].forEach(k => S(k, { o: 0, x: -40 })); S('crash', { o: 0 }); S('bn', { t: '–' }); ['in1', 'd1', 'in2', 'd2'].forEach(k => S(k, { t: '0', c: '-bad -ok' })); },
    steps: [
      { f: [110, 290], cap: 'Batch 0 arrives with 3 rows. Both sinks write it.', do: S => { S('bn', { t: '0' }); S('o0', { o: 1, x: 0 }); S('a0', { o: 1, x: 0 }); S('in1', { t: '3' }); S('d1', { t: '3' }); S('in2', { t: '3' }); S('d2', { t: '3' }); } },
      { f: [170, 400], cap: 'Batch 1: BEFORE overwrites today’s folder and batch 0 is gone.', do: S => { S('bn', { t: '1' }); S('o0', { o: 0, y: 10 }); S('o1', { o: 1, x: 0 }); S('a1', { o: 1, x: 0 }); S('in1', { t: '6' }); S('d1', { t: '3', c: '+bad' }); S('in2', { t: '6' }); S('d2', { t: '6' }); } },
      { f: [170, 400], cap: 'Batch 2: BEFORE keeps only the last batch. 9 rows in, 3 on disk.', key: true, do: S => { S('bn', { t: '2' }); S('o1', { o: 0, y: 10 }); S('o2', { o: 1, x: 0 }); S('a2', { o: 1, x: 0 }); S('in1', { t: '9' }); S('d1', { t: '3' }); S('in2', { t: '9' }); S('d2', { t: '9' }); } },
      { f: [10, 240], cap: 'Crash: batch 2 replays. AFTER rewrites batch=2/ and nothing else.', do: S => { S('crash', { o: 1 }); S('f2', { c: '+pop' }); S('a2', { c: '+pop' }); } },
      { f: [200, 390], cap: 'Same batch written twice, same data on disk: 9 in, 9 on disk.', final: true, do: S => { S('d2', { c: '+ok' }); S('f2', { c: '-pop' }); S('a2', { c: '-pop' }); } }
    ]
  };

  // 2. A batch is finished only after its output commits
  X['retry-safe-monthly-loads'] = {
    label: 'A monthly load. If the manifest records the month before gold is written, a crash leaves a hole that reruns skip. If gold is written first and the manifest is renamed into place last, a rerun loads the month again.',
    h: 236,
    svg: () => {
      let s = DEFS;
      const lane = (y, title, cls, p) => {
        let o = T('', 10, y, title, 'hd ' + cls);
        ['bronze', 'silver', 'gold'].forEach((n, i) => {
          const x = 10 + i * 64;
          o += `<g class="${['Lb', 'Ls', 'Lg'][i]}">` + CYL(x, y + 12, 52, 52) + '</g>' + T('', x + 26, y + 76, n, ['tb', 'ts', 'tg'][i] + ' lb', 'middle');
          o += G(p + 'b' + i, R(x + 7, y + 26, 38, 30, ['lvB', 'lvS', 'lvG'][i], 4));
        });
        o += arrow(63, y + 38, 73, y + 38) + arrow(127, y + 38, 137, y + 38);
        o += PAGE(238, y + 12, 156, 58) + T('', 248, y + 29, 'manifest.json', 'lb');
        o += T('', 248, y + 45, '2024-01 ✓  2024-02 ✓', 'lb');
        o += G(p + 'm', T('', 248, y + 61, '2024-03 ✓', p === 'u' ? 'warn' : 'ok'));
        // write order: a numbered badge on the object written first and second
        const c = p === 'u' ? '#ff6b6b' : '#4ade80';
        o += p === 'u' ? NUM(238, y + 13, 1, c) + NUM(138, y + 15, 2, c) : NUM(138, y + 15, 1, c) + NUM(238, y + 13, 2, c);
        return o;
      };
      s += lane(14, 'UNSAFE · record the month first', 'bad', 'u');
      s += lane(132, 'SAFE · commit gold first, record it last', 'ok', 's');
      s += G('ucr', BOLT(207, 30) + T('', 217, 66, 'crash', 'warn', 'middle')) + G('scr', BOLT(207, 148) + T('', 217, 184, 'crash', 'warn', 'middle'));
      s += G('skip', T('', 10, 112, 'rerun skips 2024-03 → gold has a hole', 'bad'));
      s += G('tmp', R(238, 210, 156, 20, 'frw', 5) + T('', 248, 224, 'manifest.tmp → renamed', 'lb'));
      s += G('again', T('', 10, 228, 'rerun loads 2024-03 again', 'ok'));
      return s;
    },
    init: S => { ['u', 's'].forEach(p => { [0, 1, 2].forEach(i => S(p + 'b' + i, { c: '-cr', sy: 0 })); S(p + 'm', { o: 0 }); }); ['ucr', 'scr', 'skip', 'tmp', 'again'].forEach(k => S(k, { o: 0 })); },
    steps: [
      { f: [10, 190], cap: 'Loading month 2024-03: bronze, then silver fill up.', do: S => { ['u', 's'].forEach(p => { S(p + 'b0', { sy: 1 }); S(p + 'b1', { sy: 1 }); }); } },
      { f: [130, 394], cap: 'UNSAFE marks 2024-03 done in the manifest before gold is written. Gold starts filling.', do: S => { S('um', { o: 1 }); S('ub2', { sy: .45 }); S('sb2', { sy: .45 }); } },
      { f: [130, 260], cap: 'The job crashes halfway through the gold write.', key: true, do: S => { S('ucr', { o: 1 }); S('scr', { o: 1 }); S('ub2', { c: '+cr' }); S('sb2', { c: '+cr' }); } },
      { f: [0, 240], cap: 'Rerun: UNSAFE trusts the manifest and skips the month, so gold keeps a hole. SAFE never recorded it, so it loads it again.', key: true, do: S => { S('skip', { o: 1 }); S('scr', { o: 0 }); S('again', { o: 1 }); S('sb2', { c: '-cr', sy: 1 }); } },
      { f: [238, 394], cap: 'SAFE writes manifest.tmp, then renames it: 2024-03 is recorded last.', final: true, do: S => { S('tmp', { o: 1 }); S.after(reduce ? 0 : 1100, () => S('sm', { o: 1 })); } }
    ]
  };

  // 3. Late data is why incremental models need a lookback
  X['incremental-model-lookback'] = {
    label: 'A late order for Thursday arrives after the warehouse has reached Friday. Reading only newer dates misses it; re-reading the last three days picks it up, and delete+insert on order_id keeps one row per order.',
    h: 212,
    svg: () => {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      let s = DEFS;
      const cx = i => 96 + i * 50;
      s += T('', 10, 44, 'warehouse', 'lb') + T('', 10, 56, 'fct_orders', 'lb');
      s += T('', 10, 124, 'source', 'lb') + T('', 10, 136, 'orders', 'lb');
      // the 3-day lookback window sits behind Thu–Sat
      s += G('lb', `<rect x="${cx(3) - 25}" y="20" width="150" height="132" rx="10" fill="rgba(90,215,255,.07)" stroke="rgba(90,215,255,.55)" stroke-dasharray="4 4"/>` + `<path d="M${cx(3) - 20} 158 v6 h140 v-6" class="lna"/>` + T('', cx(4), 180, 'lookback: 3 days (Thu–Sat)', 'a', 'middle'));
      const tile = (x, y) => `<g filter="url(#bxsh)"><rect x="${x}" y="${y}" width="40" height="40" rx="6" class="ic"/></g><path d="M${x + 6} ${y} v-3 M${x + 34} ${y} v-3" stroke="#5b6e96" stroke-width="2" stroke-linecap="round"/><rect x="${x}" y="${y}" width="40" height="9" rx="4" fill="rgba(255,107,107,.35)"/>`;
      days.forEach((d, i) => { s += T('', cx(i), 14, d, 'lb', 'middle') + tile(cx(i) - 20, 26) + tile(cx(i) - 20, 106); });
      [0, 1, 2, 3, 4].forEach(i => { s += G('w' + i, chips(cx(i) - 13, 46, 2, 'c0')); });
      s += G('w5', chips(cx(5) - 13, 46, 2, 'c0'));
      [0, 1, 2, 3, 4, 5].forEach(i => { s += G('s' + i, chips(cx(i) - 13, 126, 2, 'cn')); });
      s += G('late', `<rect x="${cx(3) - 5}" y="136" width="11" height="8" rx="2" class="c2"/>`) + G('lateL', ENV(cx(3) - 52, 88) + CLK(cx(3) + 46, 93, 6) + T('', cx(3), 97, 'late order', 'warn', 'middle'));
      s += G('lateUp', `<rect x="${cx(3) - 5}" y="58" width="11" height="8" rx="2" class="c2"/>`);
      s += G('miss', T('', cx(3), 182, 'missed for good', 'bad', 'middle'));
      s += G('hw', `<rect x="${cx(5) - 25}" y="100" width="50" height="52" rx="8" class="frb"/>` + T('', cx(5), 168, 'only > Fri', 'bad', 'middle'));
      s += G('one', T('', 96 + 2.5 * 50, 204, 'delete+insert on order_id → one row per order', 'ok', 'middle'));
      return s;
    },
    init: S => { S('w5', { o: 0 }); ['late', 'lateL', 'lateUp', 'miss', 'hw', 'lb', 'one'].forEach(k => S(k, { o: 0 })); S('lateUp', { y: 70 }); S('lb', { x: 0 }); },
    steps: [
      { f: [0, 230], cap: 'The warehouse has orders up to Friday.', do: () => { } },
      { f: [190, 300], cap: 'A late order for Thursday shows up with Saturday’s orders.', do: S => { S('late', { o: 1 }); S('lateL', { o: 1 }); } },
      { f: [190, 380], cap: 'Strict high-water mark: only dates after Friday are read. Thursday’s late order is missed.', key: true, do: S => { S('hw', { o: 1 }); S('w5', { o: 1 }); S('miss', { o: 1 }); } },
      { f: [221, 371], cap: 'With a 3-day lookback, each run re-reads Thu–Sat and the late order gets in.', key: true, do: S => { S('hw', { o: 0 }); S('miss', { o: 0 }); S('lb', { o: 1 }); S('lateUp', { o: 1, y: 0 }); S('lateL', { o: 0 }); } },
      { f: [221, 371], cap: 'Re-read orders replace their rows (delete+insert on order_id), so nothing is duplicated.', final: true, do: S => { S('one', { o: 1 }); [3, 4, 5].forEach(i => S('w' + i, { c: '+pop' })); } }
    ]
  };

  // 4. Asking for force-destroy is not the same as receiving it
  X['terraform-production-guardrails'] = {
    label: 'A caller asks for force_destroy = true. In dev the request is used as given; in prod the module turns the effective value into false, and a mocked plan test proves it.',
    h: 206,
    svg: () => {
      let s = DEFS;
      s += G('req', PAGE(6, 74, 160, 56, 'ic') + `<rect x="6" y="74" width="4" height="56" rx="2" fill="#ffb547"/>` + T('', 18, 93, 'request', 'lb') + T('', 18, 112, 'force_destroy = true', 'warn'));
      const env = (y, name, k) => `<g filter="url(#bxsh)">${R(236, y, 158, 62, 'ic')}</g>` + STK(358, y + 12, name === 'prod' ? '#4ade80' : '#ffb547') + T('', 246, y + 18, name, 'hd') + T('', 246, y + 36, 'effective', 'lb') + T(k, 246, y + 54, '–', 'big');
      s += env(14, 'dev', 'dv') + env(126, 'prod', 'pv');
      s += `<path d="M166 102 C 196 102, 200 45, 234 45" class="ln"/><path d="M166 102 C 196 102, 200 157, 234 157" class="ln"/>`;
      s += G('pk1', `<circle cx="168" cy="102" r="5" class="c2"/>`) + G('pk2', `<circle cx="168" cy="102" r="5" class="c2"/>`);
      s += G('shield', `<path d="M200 128 l16 -7 l16 7 v10 c0 10 -7 16 -16 19 c-9 -3 -16 -9 -16 -19z" class="frg" filter="url(#bxsh)"/>` + LOCK(208, 128));
      s += G('test', R(6, 150, 184, 46, 'frg') + CHK(20, 173) + T('', 34, 167, 'terraform test, mocked', 'lb') + T('', 34, 185, 'prod + true → false', 'ok'));
      return s;
    },
    init: S => { S('req', { o: 0 }); S('pk1', { o: 0, x: 0, y: 0 }); S('pk2', { o: 0, x: 0, y: 0 }); S('shield', { o: 0 }); S('test', { o: 0 }); S('dv', { t: '–', c: '-warn' }); S('pv', { t: '–', c: '-ok' }); },
    steps: [
      { f: [0, 170], cap: 'The caller asks for force_destroy = true.', do: S => S('req', { o: 1 }) },
      { f: [150, 394], cap: 'Dev: the request is used as given, so dev gets true.', do: S => { S('pk1', { o: 1, x: 62, y: -57 }); S('dv', { t: 'true', c: '+warn' }); } },
      { f: [190, 394], cap: 'Prod: the guardrail turns it into false. The environment decides.', key: true, do: S => { S('shield', { o: 1 }); S('pk2', { o: 1, x: 32, y: 40 }); S('pv', { t: 'false', c: '+ok' }); } },
      { f: [0, 200], cap: 'A test plans prod with force_destroy = true on purpose.', do: S => S('test', { o: 1 }) },
      { f: [0, 200], cap: 'It passes at plan time with a mocked provider. No AWS needed.', final: true, do: S => S('test', { c: '+pop' }) }
    ]
  };

  // 5. When two teammates save at the same time
  X['conflict-safe-collaboration'] = {
    h: 218,
    label: 'Two editors load version 12 of a roster. A saves and the server moves to 13. B saves with version 12 and gets 409 Conflict instead of silently overwriting; B then loads the latest version.',
    svg: () => {
      let s = DEFS;
      const ed = (k, y, name) => `<g filter="url(#bxsh)">${R(10, y, 130, 64, 'ic')}</g>` + AV(32, y + 22, 12, k === 'A' ? '#5ad7ff' : '#8f8cff') + T('', 52, y + 26, name, 'hd') + T(k + 'v', 20, y + 52, '–', 'big') + T(k + 's', 64, y + 52, '', 'lb');
      s += ed('A', 14, 'EDITOR A') + ed('B', 128, 'EDITOR B');
      s += `<g filter="url(#bxsh)">${R(244, 60, 148, 76, 'fr2')}</g>` + [0, 1, 2].map(i => `<rect x="366" y="${110 + i * 7}" width="20" height="5" rx="1.5" class="icc"/><circle cx="383" cy="${112.5 + i * 7}" r="1.2" class="ok"/>`).join('') + T('', 254, 78, 'SERVER · roster', 'hd') + T('sv', 254, 102, 'version 12', 'big') + G('svs', T('', 254, 124, 'checks versions', 'lb'));
      s += `<path d="M140 46 L244 86" class="ln dash"/><path d="M140 160 L244 112" class="ln dash"/>`;
      s += G('pa', `<rect x="146" y="38" width="38" height="16" rx="4" class="c0"/>` + T('', 165, 49.5, 'v12', 'bdg', 'middle'));
      s += G('pb', `<rect x="146" y="152" width="38" height="16" rx="4" class="c1"/>` + T('', 165, 163.5, 'v12', 'bdg', 'middle'));
      s += G('c409', R(244, 146, 148, 26, 'frb', 6) + T('', 254, 163, '409 · not written', 'bad'));
      s += G('opts', T('', 10, 210, 'B: load latest · overwrite only if chosen', 'a'));
      return s;
    },
    init: S => { S('Av', { t: '–' }); S('Bv', { t: '–' }); S('sv', { t: 'version 12', c: '-ok' }); ['pa', 'pb', 'c409', 'opts'].forEach(k => S(k, { o: 0, x: 0, y: 0 })); S('As', { t: '' }); S('Bs', { t: '' }); S('Bv', { c: '-bad' }); },
    steps: [
      { f: [10, 140], cap: 'A and B both load version 12 of the roster.', do: S => { S('Av', { t: 'v12' }); S('Bv', { t: 'v12' }); } },
      { f: [140, 392], cap: 'A saves first. Versions match, so the server writes and moves to 13.', do: S => { S('pa', { o: 1, x: 58, y: 22 }); S('sv', { t: 'version 13', c: '+ok' }); S.after(reduce ? 0 : 700, () => { S('Av', { t: 'v13' }); S('As', { t: 'saved ✓' }); }); } },
      { f: [140, 392], cap: 'B saves too, still sending version 12.', do: S => { S('pa', { o: 0 }); S('pb', { o: 1, x: 58, y: -26 }); } },
      { f: [244, 392], cap: '12 ≠ 13: the server answers 409 Conflict and writes nothing.', key: true, do: S => { S('pb', { o: 0, x: 0, y: 0 }); S('c409', { o: 1 }); S('Bs', { t: 'out of date' }); S('Bv', { c: '+bad' }); } },
      { f: [0, 240], cap: 'B sees what changed and loads the latest. Overwriting needs an explicit choice.', final: true, do: S => { S('opts', { o: 1 }); S('Bv', { t: 'v13', c: '-bad' }); S('Bs', { t: 'reloaded' }); } }
    ]
  };

  // 6. A prediction is only as good as its last reading
  X['fresh-data-predictions'] = {
    label: 'Glucose falling 2 mg/dL a minute, last reading 110 four minutes ago. Projecting from the reading time says LOW in about 20 minutes; projecting from now says about 16. When the newest reading is 15 minutes old, it shows nothing.',
    h: 214,
    svg: () => {
      const X0 = 52, PX = 6.4, xm = m => X0 + (m + 18) * PX, ym = v => 178 - (v - 64) * 1.95;
      let s = DEFS;
      s += `<rect x="${X0}" y="12" width="${xm(30) - X0}" height="184" rx="8" fill="rgba(255,255,255,.015)"/>`;
      s += `<path d="M${X0} ${ym(70)} L${xm(30)} ${ym(70)}" class="lnb dash"/>` + T('', X0 - 6, ym(70) + 4, 'low 70', 'bad', 'end');
      s += `<path d="M${X0} 196 L${xm(30)} 196" class="ln"/>`;
      [-15, 0, 15, 30].forEach(m => { s += T('', xm(m), 210, (m > 0 ? '+' : '') + m + ' min', 'lb', 'middle'); });
      s += G('now', `<path d="M${xm(0)} 12 L${xm(0)} 196" class="lna"/>` + T('', xm(0) + 5, 24, 'now', 'a'));
      [[-16, 134], [-12, 126], [-8, 118], [-4, 110]].forEach(([m, v], i) => { s += G('r' + i, `<circle cx="${xm(m)}" cy="${ym(v)}" r="4.5" class="c0"/>`); });
      s += G('rl', CLK(xm(-4) - 114, ym(110) + 18, 6, '#8a93a6') + T('', xm(-4) - 6, ym(110) + 22, '110 · 4 min old', 'lb', 'end'));
      s += G('p1', `<path d="M${xm(-4)} ${ym(110)} L${xm(16)} ${ym(70)}" class="lnw dash"/>` + T('', 250, 40, 'from the reading time:', 'lb') + T('', 250, 56, 'LOW in ~20 min', 'warn'));
      s += G('p2', `<path d="M${xm(0)} ${ym(102)} L${xm(16)} ${ym(70)}" class="lng"/><circle cx="${xm(16)}" cy="${ym(70)}" r="4" class="cg"/>` + BELL(xm(16), ym(70) - 22) + T('', 250, 84, 'from now:', 'lb') + T('', 250, 100, 'LOW in ~16 min', 'ok'));
      s += G('stale', `<g filter="url(#bxsh)">${R(248, 32, 150, 78, 'ic', 8)}</g>` + CLK(266, 54, 8, '#8a93a6') + T('', 282, 51, 'last reading', 'lb') + T('', 282, 66, '15 min old', 'lb') + `<rect x="258" y="80" width="110" height="20" rx="10" fill="rgba(138,147,166,.18)" stroke="#5b6e96"/>` + T('', 313, 94, 'no fresh data', 'dim', 'middle'));
      return s;
    },
    init: S => { [0, 1, 2, 3].forEach(i => S('r' + i, { o: 0 })); ['rl', 'p1', 'p2', 'stale'].forEach(k => S(k, { o: 0 })); S('now', { x: 0 }); },
    steps: [
      { f: [20, 180], cap: 'Readings fall 2 mg/dL a minute. The newest is 110, from 4 minutes ago.', do: S => { [0, 1, 2, 3].forEach(i => S('r' + i, { o: 1 })); S('rl', { o: 1 }); } },
      { f: [170, 400], cap: 'Projected from the reading time, it says LOW in ~20 min: 4 minutes late.', do: S => S('p1', { o: 1 }) },
      { f: [170, 400], cap: 'Projected from now, the same readings say LOW in ~16 min.', key: true, do: S => { S('p1', { o: .35 }); S('p2', { o: 1 }); } },
      { f: [130, 330], cap: 'No new reading arrives. At 15 minutes old, the data counts as stale.', do: S => { S('now', { x: 11 * 6.4 }); [0, 1, 2, 3].forEach(i => S('r' + i, { o: .3 })); S('rl', { o: .3 }); S('p1', { o: 0 }); S('p2', { o: 0 }); } },
      { f: [240, 400], cap: 'Stale data: it shows no warning rather than a confident guess.', final: true, do: S => S('stale', { o: 1 }) }
    ]
  };

  // 7. Every contact export is its own file format
  X['messy-contact-imports'] = {
    label: 'A vCard, a CSV and a meeting invite describe the same person. Quoted-printable is decoded, CSV aliases map to one field, phone numbers and emails are dropped, and one small record comes out.',
    h: 212,
    svg: () => {
      let s = DEFS;
      const file = (k, y, n, sub) => G(k, DOC(14, y, n.split('.').pop() === 'vcf' ? '.vcf' : '.' + n.split('.').pop(), { vcf: 'c0', csv: 'cg', ics: 'c2' }[n.split('.').pop()]) + T('', 50, y + 17, n, '') + T('', 50, y + 33, sub, 'lb'));
      s += file('f0', 8, 'card.vcf', 'vCard 2.1') + file('f1', 56, 'contacts.csv', 'Google, LinkedIn') + file('f2', 104, 'invite.ics', 'meeting invite');
      s += arrow(158, 29, 166, 66) + arrow(158, 77, 166, 77) + arrow(158, 125, 166, 88);
      s += R(168, 54, 64, 46, 'fr2') + T('', 200, 74, 'one', 'lb', 'middle') + T('', 200, 89, 'schema', 'lb', 'middle');
      s += G('note', R(8, 160, 224, 44, 'frw', 7) + T('n1', 18, 177, '', 'lb') + T('n2', 18, 195, '', 'warn'));
      s += arrow(234, 77, 254, 77);
      s += G('card', `<g filter="url(#bxsh)">${R(256, 14, 136, 126, 'frg')}</g>` + AV(374, 34, 11) + T('', 266, 36, 'José García', 'big') + T('', 266, 60, 'role', 'lb') + T('', 266, 80, 'company', 'lb') + T('', 266, 100, 'notes', 'lb') + T('', 266, 124, 'nothing else', 'ok'));
      s += G('ph', R(262, 156, 58, 20, 'frb', 5) + T('', 270, 170, 'phone', 'bad'));
      s += G('em', R(328, 156, 58, 20, 'frb', 5) + T('', 336, 170, 'email', 'bad'));
      s += G('drop', T('', 262, 198, 'dropped on purpose', 'bad'));
      return s;
    },
    init: S => { ['f0', 'f1', 'f2', 'note', 'card', 'drop'].forEach(k => S(k, { o: 0 })); S('ph', { o: 0, y: -50 }); S('em', { o: 0, y: -50 }); S('n1', { t: '' }); S('n2', { t: '', c: '-ok +warn' }); },
    steps: [
      { f: [0, 232], cap: 'Three exports describe the same person, each in its own format.', do: S => ['f0', 'f1', 'f2'].forEach(k => S(k, { o: 1 })) },
      { f: [0, 232], cap: 'vCard 2.1 uses quoted-printable: Jos=C3=A9 is decoded to José.', key: true, do: S => { S('note', { o: 1 }); S('n1', { t: 'Jos=C3=A9 Garc=C3=ADa' }); S('n2', { t: '→ José García', c: '-warn +ok' }); } },
      { f: [0, 232], cap: 'CSV headers are matched against aliases, so every export fills the same field.', do: S => { S('n1', { t: '“Organization 1 - Name”' }); S('n2', { t: '→ company field' }); } },
      { f: [234, 400], cap: 'Phone numbers and emails are dropped on purpose.', key: true, do: S => { S('card', { o: 1 }); S('ph', { o: 1, y: 0 }); S('em', { o: 1, y: 0 }); S('drop', { o: 1 }); } },
      { f: [234, 400], cap: 'One small record: name, role, company and notes.', final: true, do: S => { S('ph', { o: 0, y: 24 }); S('em', { o: 0, y: 24 }); S('drop', { o: 0 }); S('card', { c: '+pop' }); } }
    ]
  };

  // Sagi: load the speech model once, not once per question (bars are to scale: 88 units = 1 second)
  X['warm-speech-engine'] = {
    label: 'Before, every question loaded the speech model and then wrote down the words, 2.8 seconds in the test. After, the model loads once when the app opens, and each question takes about 0.7 seconds.',
    h: 212,
    svg: () => {
      let s = DEFS;
      const load = (k, x, y) => G(k, R(x, y, 184, 24, 'frw', 5) + T('', x + 10, y + 16, 'load the model', 'warn'));
      const work = (k, x, y, w) => G(k, R(x, y, w, 24, 'frg', 5) + T('', x + 8, y + 16, 'listen', 'ok'));
      s += T('', 8, 16, 'BEFORE: a new program for every question', 'hd dim');
      s += load('l1', 8, 26) + work('w1', 194, 26, 64) + T('t1', 268, 42, '', 'warn');
      s += load('l2', 8, 56) + work('w2', 194, 56, 64) + T('t2', 268, 72, '', 'warn');
      s += `<path d="M8 96 H392" class="ln dash"/>`;
      s += T('', 8, 118, 'AFTER: one engine, kept ready', 'hd dim');
      s += load('l3', 8, 128) + T('t3', 202, 144, '', 'lb');
      s += work('w3', 8, 158, 66) + T('t4', 84, 174, '', 'ok') + work('w4', 194, 158, 62) + T('t5', 266, 174, '', 'ok');
      s += T('', 8, 205, 'same 1.8-second recording each time', 'lb');
      return s;
    },
    init: S => { ['l1', 'l2', 'l3', 'w1', 'w2', 'w3', 'w4'].forEach(k => S(k, { o: 0 })); ['t1', 't2', 't3', 't4', 't5'].forEach(k => S(k, { t: '' })); },
    steps: [
      { f: [0, 330], cap: 'A question arrives. The program starts and loads the speech model first.', do: S => S('l1', { o: 1 }) },
      { f: [0, 330], cap: 'Only then does it listen: 2.8 seconds in total.', key: true, do: S => { S('w1', { o: 1 }); S('t1', { t: '2.8 s' }); } },
      { f: [0, 330], cap: 'The program closes, so the next question pays for loading again.', do: S => { S('l2', { o: 1 }); S('w2', { o: 1 }); S('t2', { t: 'and again' }); } },
      { f: [0, 330], cap: 'Now the model loads once, in the background, when the app opens.', key: true, do: S => { S('l3', { o: 1 }); S('t3', { t: 'when the app opens' }); } },
      { f: [0, 330], cap: 'Every question after that takes about 0.7 seconds.', final: true, do: S => { S('w3', { o: 1 }); S('t4', { t: '0.76 s' }); S('w4', { o: 1 }); S('t5', { t: '0.68 s' }); } }
    ]
  };

  /* =====================================================================
     PROJECT EXPLAINERS (home page project cards)
     ===================================================================== */

  // Sagi: everything happens on the PC
  X['proj-sagi'] = {
    label: 'You speak, type or add a file. Speech to text, the AI model and the voice all run on your own PC, and the answer comes back. Web search is off until you turn it on.',
    h: 190,
    svg: () => {
      let s = DEFS;
      s += R(120, 8, 160, 146, 'fr2', 12) + T('', 200, 28, 'your PC', 'lb', 'middle') + LOCK(256, 12);
      const box = (k, y, t) => G(k, `<g filter="url(#bxsh)">${R(136, y, 128, 28, 'frg', 7)}</g>` + T('', 200, y + 18, t, '', 'middle'));
      s += box('b0', 38, 'speech to text') + box('b1', 76, 'AI model') + box('b2', 114, 'natural voice');
      s += G('you', AV(32, 58, 17) + T('', 8, 94, 'speak, type', 'lb') + T('', 8, 109, 'or add a file', 'lb')) + arrow(66, 58, 114, 58);
      s += G('ans', arrow(284, 90, 314, 90) + R(318, 70, 74, 40, 'frg', 8) + T('', 355, 94, 'answer', 'ok', 'middle'));
      s += G('web', R(318, 14, 74, 32, 'fr', 7) + T('', 355, 34, 'web: off', 'dim', 'middle'));
      s += T('', 8, 182, 'chats, files and voice stay on the computer', 'lb');
      return s;
    },
    init: S => { ['b0', 'b1', 'b2', 'web'].forEach(k => S(k, { o: .25 })); S('you', { o: 0 }); S('ans', { o: 0, x: -8 }); },
    steps: [
      { f: [0, 280], cap: 'Speak, type or add a file.', do: S => { S('you', { o: 1 }); S('b0', { o: 1 }); } },
      { f: [110, 400], cap: 'The AI model and the voice run on the same PC.', key: true, do: S => { S('b1', { o: 1 }); S.after(700, () => S('b2', { o: 1 })); } },
      { f: [110, 400], cap: 'The answer comes back. Web search stays off until you turn it on.', final: true, do: S => { S('b2', { o: 1 }); S('ans', { o: 1, x: 0 }); S('web', { o: 1 }); } }
    ]
  };

  // Kingdom846: a live site with real visitors
  const WORLD = [
    '......XXXXXXX....XXXX.........XXXXXXXXXXXXX.....',
    '..XXXXXXXXXXXX...XXX.......XXXXXXXXXXXXXXXXXXX..',
    '..XXXXXXXXXXXXX..XX......XXXXXXXXXXXXXXXXXXXXX..',
    '.....XXXXXXXXXXX.........XXXXXXXXXXXXXXXXXXXX...',
    '......XXXXXXXXXX........XXXXXXXXXXXXXXXXXXXXX...',
    '.......XXXXXXXX........XXXXXXXXXXXXXXXXXXXXXX...',
    '........XXXXX.........XXXXXXXXXXXXXXXXXXXXX.....',
    '.........XXX.........XXXXXXXXX.XXXXXXXXXXX......',
    '..........XX.........XXXXXXXXX..XX..XXXXX.......',
    '............XXX.......XXXXXXX.......XXXXXX......',
    '............XXXXX......XXXXXX.........XXXXXX....',
    '............XXXXXX.....XXXXX............XXXX....',
    '.............XXXXX.....XXXX..X.........XXXXXX...',
    '.............XXXX......XXX............XXXXXXX...',
    '..............XXX.......XX.............XXXXXX...',
    '..............XX.......................XX....X..'
  ];
  X['proj-kingdom'] = {
    label: 'Kingdom846 is a live site: 1,719 visits and 5,968 page views from 58 countries. The lit dots are illustrative, not real locations.',
    h: 196,
    svg: () => {
      let s = '', land = [];
      WORLD.forEach((row, r) => [...row].forEach((c, k) => { if (c === 'X') land.push([18 + k * 7.6, 14 + r * 8.6]); }));
      s += land.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" class="cn"/>`).join('');
      // 58 lit dots, spread with a fixed seed
      let seed = 846; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const pick = [...land].sort(() => rnd() - .5).slice(0, 58);
      pick.forEach(([x, y], i) => { s += G('d' + i, `<circle cx="${x}" cy="${y}" r="2.6" class="c0"/>`); });
      s += T('', 392, 190, 'dots illustrative', 'lb', 'end');
      s += CASTLE(12, 158) + T('', 46, 172, 'Kingdom846', 'tb') + T('', 46, 186, 'live site', 'lb');
      return DEFS + s;
    },
    init: S => { for (let i = 0; i < 58; i++) S('d' + i, { o: 0 }); },
    steps: [
      { f: [80, 320], cap: 'A live site people use: rosters, applications, rankings and voting.', do: S => { for (let i = 0; i < 10; i++) S('d' + i, { o: 1 }); } },
      { f: [80, 320], cap: '1,719 visits and 5,968 page views, from 58 countries.', do: S => { for (let i = 10; i < 34; i++) S('d' + i, { o: 1 }); } },
      { f: [80, 320], cap: 'Visitors from 58 countries.', final: true, do: S => { for (let i = 34; i < 58; i++) S('d' + i, { o: 1 }); } }
    ]
  };

  // Weblog Stream: late, duplicate and broken events
  X['proj-weblog'] = {
    label: 'Events from Kafka go through Spark. A duplicate is dropped by event_id, a broken event goes to dead_letter with its reason, a late event still counts inside the 10-minute watermark, and each micro-batch is written to its own batch folder.',
    h: 206,
    svg: () => {
      let s = DEFS;
      s += R(4, 70, 96, 52, 'ic') + T('', 12, 90, 'Kafka', '') + T('', 12, 108, 'weblog.events', 'lb') + [0, 1, 2].map(i => `<path d="M62 ${80 + i * 6} h30" class="icl"/><circle cx="${70 + i * 7}" cy="${80 + i * 6}" r="1.8" class="c0"/>`).join('');
      s += R(142, 58, 124, 76, 'fr2') + STAR(252, 72, 7) + T('', 152, 78, 'Spark', '') + T('', 152, 96, 'dedupe event_id', 'lb') + T('', 152, 112, 'watermark 10 min', 'lb') + T('', 152, 126, 'validate', 'lb');
      s += FLD(300, 6, 96, 70, 'fdg') + T('', 310, 30, 'events/', 'ok') + T('bid', 310, 46, 'batch=12/', 'lb');
      s += FLD(300, 110, 96, 70, 'fdb') + T('', 308, 134, 'dead_letter/', 'bad') + T('', 308, 150, 'rejected_by', 'lb');
      s += arrow(100, 96, 140, 96) + arrow(266, 84, 298, 44) + arrow(266, 110, 298, 140);
      const ev = (k, cls, lbl) => G(k, `<rect x="26" y="134" width="30" height="16" rx="4" class="${cls}"/>` + T('', 41, 145.5, lbl, 'bdg', 'middle'));
      s += ev('e0', 'c0', 'ok') + ev('e1', 'c1', 'dup') + ev('e2', 'cr', 'bad') + ev('e3', 'c2', 'late');
      s += G('t1', T('', 8, 200, 'same event_id → dropped', 'v')) + G('t2', T('', 396, 200, 'missing event_time → dead letter', 'bad', 'end')) + G('t3', T('', 396, 200, '6 min late, inside the watermark', 'warn', 'end')) + G('t4', T('', 396, 200, 'replay rewrites batch=12/ only', 'ok', 'end'));
      return s;
    },
    init: S => { ['e0', 'e1', 'e2', 'e3'].forEach(k => S(k, { o: 0, x: 0, y: 0 })); ['t1', 't2', 't3', 't4'].forEach(k => S(k, { o: 0 })); },
    steps: [
      { f: [266, 400], cap: 'Web events arrive from the weblog.events topic.', do: S => { S('e0', { o: 1, x: 284, y: -82 }); } },
      { f: [0, 240], cap: 'A duplicate (same event_id) is dropped by the dedupe step.', do: S => { S('e1', { o: 1, x: 80, y: -68 }); S('t1', { o: 1 }); S.after(reduce ? 0 : 1000, () => S('e1', { o: 0 })); } },
      { f: [266, 400], cap: 'A broken event goes to dead_letter/ with the reason, never dropped.', key: true, do: S => { S('t1', { o: 0 }); S('e2', { o: 1, x: 330, y: 22 }); S('t2', { o: 1 }); } },
      { f: [266, 400], cap: 'A late event still counts if it is inside the 10-minute watermark.', do: S => { S('t2', { o: 0 }); S('e3', { o: 1, x: 328, y: -82 }); S('t3', { o: 1 }); } },
      { f: [150, 400], cap: 'Each micro-batch lands in its own batch=<id>/ folder, so a replay is safe.', final: true, do: S => { S('t3', { o: 0 }); S('t4', { o: 1 }); S('bid', { c: '+pop' }); } }
    ]
  };

  // NYC Taxi Lakehouse: bronze → silver → gold, manifest last
  X['proj-nyc'] = {
    label: 'One month at a time through bronze, silver and gold. Bad rows are quarantined in silver, gold aggregates per zone and day with salting, and the manifest records the month only after gold is written.',
    h: 186,
    svg: () => {
      let s = DEFS;
      const layer = (i, n, sub) => `<g class="${['Lb', 'Ls', 'Lg'][i]}">` + CYL(8 + i * 98, 34, 88, 100) + '</g>' + T('', 52 + i * 98, 30, n, ['tb', 'ts', 'tg'][i] + ' hd', 'middle') + T('', 52 + i * 98, 146, sub, 'lb', 'middle') + G('f' + i, `<rect x="${18 + i * 98}" y="62" width="68" height="56" rx="5" class="${['lvB', 'lvS', 'lvG'][i]}" opacity=".85"/>`);
      s += layer(0, 'BRONZE', 'raw files') + layer(1, 'SILVER', 'checked') + layer(2, 'GOLD', 'zone × day');
      s += arrow(96, 86, 104, 86) + arrow(194, 86, 202, 86);
      s += PAGE(304, 36, 90, 100) + T('', 312, 58, 'manifest', 'hd') + T('', 312, 80, '2024-01 ✓', 'lb') + G('m2', T('', 312, 100, '2024-02 ✓', 'ok')) + T('', 312, 124, 'written last', 'lb');
      s += T('mo', 304, 22, 'month 2024-02', 'a');
      s += G('q', R(106, 156, 88, 22, 'frb', 5) + T('', 114, 171, 'quarantine', 'bad'));
      s += G('salt', T('', 206, 172, 'salted: skewed zones split', 'lb'));
      return s;
    },
    init: S => { [0, 1, 2].forEach(i => S('f' + i, { sy: 0 })); ['m2', 'q', 'salt'].forEach(k => S(k, { o: 0 })); },
    steps: [
      { f: [0, 110], cap: 'One source month lands in bronze as delivered.', do: S => S('f0', { sy: 1 }) },
      { f: [100, 200], cap: 'Silver applies an explicit schema; bad rows go to quarantine, not the bin.', do: S => { S('f1', { sy: 1 }); S('q', { o: 1 }); } },
      { f: [200, 394], cap: 'Gold: trips and revenue per zone per day, salted because a few zones dominate.', do: S => { S('f2', { sy: 1 }); S('salt', { o: 1 }); } },
      { f: [300, 394], cap: 'Only after gold is written does the manifest record the month.', final: true, do: S => S('m2', { o: 1 }) }
    ]
  };

  // Retail Warehouse: star schema and a reconciliation test
  X['proj-retail'] = {
    w: 444,
    label: 'dbt models in retail-warehouse: fct_orders in the center with dim_customers and dim_products, fct_daily_revenue built from fct_orders, and a test that daily revenue reconciles with orders.',
    h: 200,
    svg: () => {
      let s = DEFS;
      const n = (k, x, y, w, t, sub, cls = 'ic') => G(k, `<g filter="url(#bxsh)">${R(x, y, w, 40, cls)}</g>` + TBL(x + 9, y + 9) + T('', x + 30, y + 18, t, '') + T('', x + 30, y + 33, sub, 'lb'));
      const dots = '<circle cx="128" cy="50" r="3" class="c0"/><circle cx="128" cy="148" r="3" class="c0"/><circle cx="150" cy="98" r="3" class="c0"/><circle cx="262" cy="98" r="3" class="c0"/><circle cx="292" cy="98" r="3" class="c0"/>';
      s += `<path d="M150 98 C 138 98, 140 50, 128 50" class="ln"/><path d="M150 98 C 138 98, 140 148, 128 148" class="ln"/><path d="M262 98 L292 98" class="ln"/>`;
      s += G('e1', `<path d="M150 98 C 138 98, 140 50, 128 50" class="lna"/>`) + G('e2', `<path d="M150 98 C 138 98, 140 148, 128 148" class="lna"/>`) + G('e3', `<path d="M262 98 L292 98" class="lna"/>`) + dots;
      s += n('fo', 150, 78, 112, 'fct_orders', 'incremental', 'fr2');
      s += n('dc', 2, 30, 126, 'dim_customers', 'table') + n('dp', 2, 128, 126, 'dim_products', 'SCD2 history');
      s += n('fd', 292, 78, 150, 'fct_daily_revenue', 'table');
      s += G('ok', R(150, 150, 292, 34, 'frg', 6) + CHK(168, 167) + T('', 184, 171, 'daily revenue = order revenue', 'ok'));
      return s;
    },
    init: S => { ['e1', 'e2', 'e3', 'ok'].forEach(k => S(k, { o: 0 })); ['dc', 'dp', 'fd'].forEach(k => S(k, { o: .35 })); },
    steps: [
      { f: [150, 262], cap: 'fct_orders: one row per order, money kept in integer cents.', do: S => S('fo', { c: '+pop' }) },
      { f: [0, 262], cap: 'Dimensions: customers, and products with SCD Type 2 history.', do: S => { S('dc', { o: 1 }); S('dp', { o: 1 }); S('e1', { o: 1 }); S('e2', { o: 1 }); } },
      { f: [262, 444], cap: 'fct_daily_revenue is built from fct_orders, so revenue is defined once.', do: S => { S('fd', { o: 1 }); S('e3', { o: 1 }); } },
      { f: [250, 444], cap: 'A test checks daily revenue matches order revenue to the cent.', final: true, do: S => S('ok', { o: 1 }) }
    ]
  };

  // Data Platform Terraform: modules and guardrails
  X['proj-terraform'] = {
    label: 'Three Terraform modules: a data lake with a bucket per layer, a Glue catalog, and a pipeline identity that reads raw and staging and writes staging and curated. The pipeline cannot write raw, and prod refuses force_destroy.',
    h: 200,
    svg: () => {
      let s = DEFS;
      s += G('lake', BLK(8, 14, 250, 64, 'bkb', true, false) + T('', 18, 32, 'data_lake', 'hd') + ['raw', 'staging', 'curated'].map((l, i) => R(18 + i * 78, 42, 70, 26, 'fr2', 5) + T('', 26 + i * 78, 59, l, 'lb')).join(''));
      s += G('cat', BLK(262, 14, 132, 64, 'bkb', false, true) + T('', 280, 32, 'catalog', 'hd') + T('', 280, 52, 'Glue database', 'lb') + T('', 280, 68, 'per layer', 'lb'));
      s += G('id', BLK(8, 100, 182, 64, 'bkb', true, false) + T('', 18, 118, 'pipeline_identity', 'hd') + T('', 18, 138, 'read: raw, staging', 'lb') + T('', 18, 154, 'write: staging, curated', 'lb'));
      s += G('deny', `<path d="M60 98 L52 70" class="lnb dash"/>` + T('', 56, 92, '✗', 'bad'));
      s += G('lock', BLK(194, 100, 200, 64, 'bkg', false, true) + LOCK(370, 108) + T('', 212, 118, 'prod', 'hd') + T('', 212, 138, 'force_destroy asked: true', 'lb') + T('', 212, 156, 'effective: false ✓', 'ok'));
      s += G('note', T('', 8, 190, 'no write access to raw: a test proves it', 'bad'));
      return s;
    },
    init: S => { ['lake', 'cat', 'id', 'deny', 'lock', 'note'].forEach(k => S(k, { o: 0, y: 10 })); },
    steps: [
      { f: [0, 260], cap: 'data_lake: one bucket per layer, encrypted and private.', do: S => S('lake', { o: 1, y: 0 }) },
      { f: [262, 394], cap: 'catalog: a Glue database for each layer.', do: S => S('cat', { o: 1, y: 0 }) },
      { f: [0, 190], cap: 'pipeline_identity: reads raw and staging, writes staging and curated.', do: S => S('id', { o: 1, y: 0 }) },
      { f: [0, 240], cap: 'The pipeline can’t write to raw; a plan-time test checks it.', key: true, do: S => { S('deny', { o: 1, y: 0 }); S('note', { o: 1, y: 0 }); } },
      { f: [194, 394], cap: 'Prod buckets can’t be force-destroyed, even when asked.', final: true, do: S => { S('note', { o: 0 }); S('lock', { o: 1, y: 0 }); } }
    ]
  };

  // Glucose HUD: what the glasses show
  X['proj-glucose'] = {
    label: 'The glasses show the reading and trend. Falling 2 mg/dL a minute, a predicted low appears about 16 minutes ahead; when the newest reading is 15 minutes old the display marks the data stale and the warning goes quiet.',
    h: 190,
    svg: () => {
      let s = DEFS + GLS(26, 10, 348);
      s += T('val', 50, 48, '118', 'big hud') + T('arr', 94, 48, '↘', 'hud') + T('', 50, 64, 'mg/dL', 'lb');
      const pts = [[240, 38], [262, 46], [284, 54], [306, 62], [328, 70]];
      s += `<path d="M232 94 L360 94" class="lnb dash"/>` + T('', 238, 88, 'low 70', 'bad');
      pts.forEach(([x, y], i) => { s += G('p' + i, `<circle cx="${x}" cy="${y}" r="3.5" class="hud"/>`); });
      s += G('proj', `<path d="M328 70 L352 94" class="lnw dash"/>`);
      // status pill kept inside the rounded lens
      s += G('warn', R(44, 73, 118, 23, 'frw', 6) + T('', 53, 88.5, 'LOW in ~16 min', 'warn'));
      s += G('stale', R(44, 73, 118, 23, 'fr', 6) + T('', 53, 88.5, 'data 15 min old', 'dim'));
      s += T('', 8, 156, 'source', 'lb') + T('', 8, 174, 'Libre · Dexcom · Nightscout', '') + T('', 392, 174, 'shown on G2 glasses', 'lb', 'end');
      return s;
    },
    init: S => { [0, 1, 2, 3, 4].forEach(i => S('p' + i, { o: 0 })); ['proj', 'warn', 'stale'].forEach(k => S(k, { o: 0 })); S('val', { t: '126', c: '-dim' }); },
    steps: [
      { f: [224, 374], cap: 'Readings arrive every few minutes from Libre, Dexcom or Nightscout.', do: S => { [0, 1, 2].forEach(i => S('p' + i, { o: 1 })); S('val', { t: '118' }); } },
      { f: [224, 374], cap: 'Falling 2 mg/dL a minute: the newest reading is 110.', do: S => { [3, 4].forEach(i => S('p' + i, { o: 1 })); S('val', { t: '110' }); } },
      { f: [40, 170], cap: 'Projected from now, it warns before the low: LOW in ~16 min.', key: true, do: S => { S('proj', { o: 1 }); S('warn', { o: 1 }); } },
      { f: [40, 170], cap: 'No new reading for 15 minutes: the data is stale and the warning goes quiet.', final: true, do: S => { S('proj', { o: 0 }); S('warn', { o: 0 }); S('stale', { o: 1 }); [0, 1, 2, 3, 4].forEach(i => S('p' + i, { o: .3 })); S('val', { c: '+dim' }); } }
    ]
  };

  // Who's Who: one card per person
  X['proj-whos'] = {
    label: 'Contact cards, CSVs and invites become one card per person: name, role, where you met and notes. Phone numbers and emails are dropped, and the data stays on the phone.',
    h: 190,
    svg: () => {
      let s = DEFS;
      ['.vcf', '.csv', '.ics'].forEach((f, i) => { s += DOC(20 + (i % 2) * 22, 8 + i * 48, f, ['c0', 'cg', 'c2'][i]); });
      s += arrow(78, 74, 104, 74);
      const card = (k, name, role, met) => G(k, `<g filter="url(#bxsh)">${R(108, 16, 170, 116, 'frg', 12)}</g>` + AV(136, 44) + T('', 156, 49, name, 'big') + T('', 122, 78, role, 'lb') + T('', 122, 96, met, 'lb') + T('', 122, 114, 'notes', 'lb'));
      s += card('c0', 'Person A', 'role · company', 'where you met');
      s += card('c1', 'Person B', 'role · company', 'where you met');
      s += G('ph', R(296, 30, 92, 22, 'frb', 5) + T('', 306, 46, 'phone ✗', 'bad')) + G('em', R(296, 60, 92, 22, 'frb', 5) + T('', 306, 76, 'email ✗', 'bad'));
      s += G('drop', T('', 296, 104, 'dropped', 'lb')) + T('', 8, 182, 'stays on the phone · shown on G2 glasses', 'lb') + GLS(300, 146, 84);
      return s;
    },
    init: S => { S('c0', { o: 0, x: 0, y: 10 }); S('c1', { o: 0, x: 0, y: 12 }); ['ph', 'em', 'drop'].forEach(k => S(k, { o: 0 })); },
    steps: [
      { f: [0, 280], cap: 'Import contact cards, CSVs or meeting invites.', do: S => S('c0', { o: 1, y: 0 }) },
      { f: [280, 400], cap: 'Phone numbers and emails are dropped; only what helps in a conversation stays.', key: true, do: S => { ['ph', 'em', 'drop'].forEach(k => S(k, { o: 1 })); } },
      { f: [100, 280], cap: 'Before a meeting, flip through one card per person.', final: true, do: S => { S('c0', { o: 0, y: -12 }); S('c1', { o: 1, y: 0 }); } }
    ]
  };

  /* =====================================================================
     ENGINE
     ===================================================================== */
  function mount(host, key, mode, opts = {}) {
    const def = X[key]; if (!def || !host) return null;
    addCSS();
    const hero = mode === 'hero';
    const w = def.w || 400, h = def.h || 210;
    const steps = def.steps;
    const id = 'bx' + Math.random().toString(36).slice(2, 8);
    host.classList.add('bx', hero ? 'bx-hero' : 'bx-card');
    host.innerHTML = `<div class="bx-svgwrap"><div class="bx-scroll"><svg viewBox="0 0 ${w} ${h}" style="--bx-minw:${Math.round(w * 1.1)}px" ${hero ? `role="img" aria-label="${esc(def.label)}"` : 'aria-hidden="true" focusable="false"'}>${def.svg(mode).replace(/bxa/g, id + 'a')}</svg></div><div class="bx-track" aria-hidden="true"><i class="bx-thumb"></i></div></div>` +
      `<p class="bx-cap"${hero ? ` id="${id}-cap" aria-live="polite"` : ''}><b>1</b><span></span></p>` +
      (hero ? `<div class="bx-ctl"><button type="button" data-a="play">Pause</button><button type="button" data-a="replay">Replay</button></div><ol class="bx-steps" aria-label="Steps">${steps.map((s, i) => `<li><button type="button" data-i="${i}"><i>${i + 1}</i><span>${esc(s.cap)}</span></button></li>`).join('')}</ol>` : '');
    if (!hero) host.setAttribute('aria-hidden', 'true');
    const svg = host.querySelector('svg'), capB = host.querySelector('.bx-cap b'), capS = host.querySelector('.bx-cap span');
    const els = {}; svg.querySelectorAll('[data-k]').forEach(e => { els[e.dataset.k] = e; e._x = 0; e._y = 0; e._s = 1; const t = e.getAttribute('transform'); if (t) { const m = t.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/); if (m) { e._bx = +m[1]; e._by = +m[2]; e.removeAttribute('transform'); } } });
    const apply = e => { const bx = e._bx || 0, by = e._by || 0; e.style.transform = `translate(${bx + e._x}px,${by + e._y}px)` + (e._sx != null ? ` scaleX(${e._sx})` : '') + (e._sy != null ? ` scaleY(${e._sy})` : ''); };
    Object.values(els).forEach(e => { if (e._bx != null) apply(e); });
    // narrow screens: the svg scrolls sideways in .bx-scroll; keep the fades and position bar in sync, and pan to what each step changed
    const wrap = host.querySelector('.bx-svgwrap'), scr = host.querySelector('.bx-scroll'), thumb = host.querySelector('.bx-thumb');
    let userT = 0, touched = null;
    const ov = () => { const sw = scr.scrollWidth, cw = scr.clientWidth, sl = scr.scrollLeft; if (sw <= cw + 1) { wrap.removeAttribute('data-ov'); return; }
      wrap.dataset.ov = (sl > 2 ? 'l' : '') + (sl < sw - cw - 2 ? 'r' : ''); thumb.style.width = (cw / sw * 100) + '%'; thumb.style.transform = `translateX(${sl / cw * 100}%)`; };
    scr.addEventListener('scroll', ov, { passive: true });
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => scr.addEventListener(ev, () => { userT = Date.now(); }, { passive: true }));
    if (window.ResizeObserver) new ResizeObserver(ov).observe(scr); else addEventListener('resize', ov);
    const pan = (keys, f) => {
      if (scr.scrollWidth <= scr.clientWidth + 2 || Date.now() - userT < 8000) return;
      let x0 = Infinity, x1 = -Infinity;
      if (f) [x0, x1] = f;
      else if (keys) keys.forEach(k => { const e = els[k]; if (!e || (e.style.opacity !== '' && +e.style.opacity < .5)) return; let b; try { b = e.getBBox(); } catch (_) { return; } if (!b.width) return;
        const ox = (e._bx || 0) + e._x; x0 = Math.min(x0, b.x + ox); x1 = Math.max(x1, b.x + b.width + ox); });
      if (!(x1 > x0)) return;
      const k = svg.getBoundingClientRect().width / w, cw = scr.clientWidth, max = scr.scrollWidth - cw;
      scr.scrollTo({ left: Math.max(0, Math.min(max, (x0 + x1) / 2 * k - cw / 2)), behavior: reduce ? 'auto' : 'smooth' });
    };
    const track = (fn, f) => { touched = new Set(); try { fn(); } finally { const t = touched; touched = null; requestAnimationFrame(() => pan(t, f)); } };
    const S = (k, o) => {
      const e = els[k]; if (!e) return;
      if (touched) touched.add(k);
      if (o.o != null) e.style.opacity = o.o;
      if (o.sy != null) { e._sy = o.sy; e.style.transformOrigin = 'center bottom'; e.style.transformBox = 'fill-box'; apply(e); }
      if (o.x != null || o.y != null || o.sx != null) { if (o.x != null) e._x = o.x; if (o.y != null) e._y = o.y; if (o.sx != null) { e._sx = o.sx; e.style.transformOrigin = 'left center'; e.style.transformBox = 'fill-box'; } apply(e); }
      if (o.t != null) e.textContent = o.t;
      if (o.c) o.c.split(' ').forEach(c => { if (!c) return; const sign = c[0], name = c.slice(1); const tgt = e.tagName === 'g' ? e.querySelectorAll('text,rect,circle,path') : [e];
        if (name === 'pop') { e.classList.remove('pop'); if (sign === '+') { void e.getBBox; requestAnimationFrame(() => e.classList.add('pop')); } return; }
        tgt.forEach(t => t.classList[sign === '+' ? 'add' : 'remove'](name)); });
    };
    let i = -1, timer = 0, playing = !reduce, visible = false, done = false;
    const stepBtns = hero ? [...host.querySelectorAll('.bx-steps button')] : [];
    const playBtn = hero ? host.querySelector('[data-a="play"]') : null;
    const setCap = k => { capB.textContent = k + 1; capS.textContent = steps[k].cap; stepBtns.forEach((b, j) => { if (j === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); };
    const instant = fn => { host.classList.add('instant'); fn(); void svg.getBoundingClientRect(); requestAnimationFrame(() => host.classList.remove('instant')); };
    let tgen = 0; S.after = (ms, fn) => { const g = tgen; setTimeout(() => { if (g === tgen) fn(); }, ms); };  // delayed changes don't pan: the step already framed its subject
    const reset = () => { tgen++; instant(() => def.init(S)); };
    const goto = k => { clearTimeout(timer); tgen++; instant(() => { def.init(S); for (let j = 0; j < k; j++) steps[j].do(S); track(() => steps[k].do(S), steps[k].f); }); i = k; setCap(k); };
    const dur = s => (s.final ? 4200 : s.key ? 3600 : 2600) * (hero ? 1.1 : 1);
    const next = () => {
      clearTimeout(timer);
      if (!playing || !visible) return;
      if (i >= steps.length - 1) {
        if (hero) { done = true; playing = false; if (playBtn) playBtn.textContent = 'Play'; return; }
        host.classList.add('fade'); timer = setTimeout(() => { reset(); i = -1; host.classList.remove('fade'); timer = setTimeout(next, 500); }, 450); return;
      }
      i++; track(() => steps[i].do(S), steps[i].f); setCap(i); timer = setTimeout(next, dur(steps[i]));
    };
    reset(); setCap(0); ov();
    if (reduce) goto(steps.length - 1);
    if (hero) {
      playBtn.addEventListener('click', () => {
        if (playing) { playing = false; clearTimeout(timer); playBtn.textContent = 'Play'; return; }
        playing = true; playBtn.textContent = 'Pause';
        if (done || i >= steps.length - 1) { done = false; reset(); i = -1; }
        next();
      });
      host.querySelector('[data-a="replay"]').addEventListener('click', () => { done = false; playing = !reduce; playBtn.textContent = playing ? 'Pause' : 'Play'; clearTimeout(timer); if (reduce) { goto(steps.length - 1); return; } reset(); i = -1; timer = setTimeout(next, 250); });
      stepBtns.forEach(b => b.addEventListener('click', () => { playing = false; playBtn.textContent = 'Play'; goto(+b.dataset.i); }));
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && playing && !reduce) { clearTimeout(timer); timer = setTimeout(next, i < 0 ? 500 : 900); } else clearTimeout(timer); }, { threshold: .35 });
    io.observe(host);
    if (!opts.hover) { /* plays on screen */ }
    const api = { goto, steps: steps.length, key, host }; (window.BVX.inst || (window.BVX.inst = [])).push(api); return api;
  }

  window.BVX = { X, mount, keys: () => Object.keys(X), reduce, inst: [] };
  // auto-mount anything marked up with data-bx
  const auto = () => document.querySelectorAll('[data-bx]').forEach(el => { if (!el.dataset.bxOn) { el.dataset.bxOn = 1; mount(el, el.dataset.bx, el.dataset.bxMode || 'card'); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  window.BVX.auto = auto;
})();
