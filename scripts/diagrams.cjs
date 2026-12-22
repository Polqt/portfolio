// One spec per diagram -> editable .excalidraw + SVG with the same geometry.
// Run: node scripts/diagrams.cjs
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '../src/assets/diagrams/spillway');
fs.mkdirSync(out, { recursive: true });

const INK = { ink: '#1b1a18', muted: '#6f6a62', flow: '#0a6c7e', spill: '#a4481f' };
const CSS = { ink: 'var(--ink,#1b1a18)', muted: 'var(--muted,#6f6a62)', flow: 'var(--accent,#0a6c7e)', spill: 'var(--dg-spill,#a4481f)' };
const FONT = "system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,'Cascadia Mono',Consolas,Menlo,monospace";
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const f = (v) => +v.toFixed(1);
let bend = 0;
// quadratic bow through the segment midpoint; alternates side, never moves an endpoint
const seg = ([x0, y0], [x1, y1]) => {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const k = ((bend++ % 2 ? -1 : 1) * Math.min(2.2, len / 90)) / len;
  return `Q${f((x0 + x1) / 2 - (y1 - y0) * k)} ${f((y0 + y1) / 2 + (x1 - x0) * k)} ${x1} ${y1}`;
};
const sketchRect = (x, y, w, h, r) => [
  `M${x + r} ${y}`, seg([x + r, y], [x + w - r, y]), `Q${x + w} ${y} ${x + w} ${y + r}`,
  seg([x + w, y + r], [x + w, y + h - r]), `Q${x + w} ${y + h} ${x + w - r} ${y + h}`,
  seg([x + w - r, y + h], [x + r, y + h]), `Q${x} ${y + h} ${x} ${y + h - r}`,
  seg([x, y + h - r], [x, y + r]), `Q${x} ${y} ${x + r} ${y}`,
].join(' ') + 'Z';

function diagram(name, W, H, title, desc, draw) {
  const els = [];
  const svg = [];
  let n = 0;
  const base = (type, x, y, width, height, color, extra) => {
    n += 1;
    const el = {
      id: `${name}-${n}`, type, x, y, width, height, angle: 0, strokeColor: INK[color], backgroundColor: 'transparent',
      fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null,
      roundness: null, seed: n * 7919, version: 1, versionNonce: n * 104729, isDeleted: false, boundElements: null,
      updated: 1, link: null, locked: false, ...extra,
    };
    els.push(el);
    return el;
  };
  const text = (x, y, str, o = {}) => {
    const { size = 15, color = 'ink', anchor = 'start', weight = 400, mono = false, group } = o;
    const lines = str.split('\n');
    const lh = 1.3;
    const width = Math.max(...lines.map((l) => l.length)) * size * (mono ? 0.6 : 0.52);
    const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
    // y is the vertical centre of the whole block.
    const top = y - (lines.length * size * lh) / 2;
    base('text', left, top, width, lines.length * size * lh, color, {
      text: str, originalText: str, fontSize: size, fontFamily: mono ? 3 : 2, textAlign: anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
      verticalAlign: 'top', containerId: null, lineHeight: lh, baseline: size, autoResize: true, groupIds: group ? [group] : [],
    });
    lines.forEach((l, i) => svg.push(
      `<text x="${x}" y="${(top + i * size * lh + size * 0.98).toFixed(1)}" text-anchor="${anchor}" style="fill:${CSS[color]};font:${weight} ${size}px ${mono ? MONO : FONT}">${esc(l)}</text>`));
  };
  const rect = (x, y, w, h, o = {}) => {
    const { color = 'ink', dashed = false, r = 8, width = 1.25, group } = o;
    base('rectangle', x, y, w, h, color, { roundness: { type: 3 }, strokeStyle: dashed ? 'dashed' : 'solid', strokeWidth: width > 1.5 ? 2 : 1, groupIds: group ? [group] : [] });
    svg.push(`<path d="${sketchRect(x, y, w, h, r)}" style="fill:none;stroke:${CSS[color]};stroke-width:${width}${dashed ? ';stroke-dasharray:5 5' : ''}"/>`);
  };
  const box = (x, y, w, h, head, sub, o = {}) => {
    const group = `${name}-g${n}`;
    rect(x, y, w, h, { ...o, group });
    const cx = x + w / 2;
    if (sub) {
      const k = sub.split('\n').length;
      text(cx, y + h / 2 - k * 9, head, { anchor: 'middle', size: 16, weight: 600, group });
      text(cx, y + h / 2 + 11, sub, { anchor: 'middle', size: 13.5, color: 'muted', group });
    } else text(cx, y + h / 2, head, { anchor: 'middle', size: 16, weight: 600, group });
  };
  const arrow = (points, o = {}) => {
    const { color = 'ink', dashed = false, head = true } = o;
    const [x0, y0] = points[0];
    const rel = points.map(([x, y]) => [x - x0, y - y0]);
    base(head ? 'arrow' : 'line', x0, y0, Math.max(...rel.map((p) => Math.abs(p[0]))), Math.max(...rel.map((p) => Math.abs(p[1]))), color, {
      points: rel, strokeStyle: dashed ? 'dashed' : 'solid', startBinding: null, endBinding: null, startArrowhead: null,
      endArrowhead: head ? 'triangle' : null, lastCommittedPoint: null, elbowed: false,
    });
    const d = `M${points[0].join(' ')} ` + points.slice(1).map((p, i) => seg(points[i], p)).join(' ');
    svg.push(`<path d="${d}" style="fill:none;stroke:${CSS[color]};stroke-width:1.25;stroke-linejoin:round${dashed ? ';stroke-dasharray:5 5' : ''}"/>`);
    if (head) {
      const [ax, ay] = points.at(-2);
      const [bx, by] = points.at(-1);
      const a = Math.atan2(by - ay, bx - ax);
      const p = (d2) => `${(bx - 9 * Math.cos(a + d2)).toFixed(1)} ${(by - 9 * Math.sin(a + d2)).toFixed(1)}`;
      svg.push(`<path d="M${bx} ${by} L${p(0.42)} L${p(-0.42)} Z" style="fill:${CSS[color]}"/>`);
    }
  };
  const step = (num, x, y) => {
    const group = `${name}-s${num}`;
    base('ellipse', x - 11, y - 11, 22, 22, 'flow', { groupIds: [group] });
    svg.push(`<circle cx="${x}" cy="${y}" r="11" style="fill:none;stroke:${CSS.flow};stroke-width:1.25"/>`);
    text(x, y, String(num), { size: 13, color: 'flow', weight: 600, anchor: 'middle', group });
  };
  draw({ text, box, rect, arrow, step });
  fs.writeFileSync(path.join(out, `${name}.excalidraw`), JSON.stringify({ type: 'excalidraw', version: 2, source: 'https://excalidraw.com', elements: els, appState: { viewBackgroundColor: '#ffffff', gridSize: null }, files: {} }, null, 1));
  fs.writeFileSync(path.join(out, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title + '. ' + desc)}">${svg.join('')}</svg>\n`);
}

diagram('lifecycle', 760, 690, 'Request lifecycle',
  'A client request is authenticated, decoded, planned, checked against the optional exact cache, admitted by cooldown and budget guards, dispatched to a provider, and recorded locally.',
  ({ text, box, rect, arrow, step }) => {
    box(200, 10, 260, 50, 'Your client', null);
    rect(20, 88, 540, 590, { color: 'muted', dashed: true, r: 14 });
    text(544, 108, 'spillway: one Go process, loopback', { size: 13.5, color: 'muted', anchor: 'end' });
    const rows = [
      [130, 'Authenticate', 'local key and Host check'],
      [208, 'Decode', 'one chat shape for every API'],
      [286, 'Plan', 'needs, filter, ordered candidates'],
      [364, 'Exact cache', 'opt-in, non-streaming'],
      [442, 'Admit a candidate', 'cooldown, circuit, budget'],
      [520, 'Dispatch', 'intent is saved before the call'],
      [598, 'Account', 'tokens and cost, local SQLite'],
    ];
    arrow([[330, 60], [330, 130]], { color: 'flow' });
    rows.forEach(([y, h, s], i) => {
      box(200, y, 260, 58, h, s);
      step(i + 1, 215, y + 15);
      if (i < 6) arrow([[330, y + 58], [330, y + 78]], { color: 'flow' });
    });
    const exits = [[159, '401 or 403'], [315, '400: no\ncapable model'], [393, 'cache hit:\nanswer, cost 0'], [471, '429 or 503:\nnobody can serve']];
    exits.forEach(([y, label]) => {
      arrow([[200, y], [170, y]], { color: 'muted' });
      text(162, y, label, { size: 13.5, color: 'muted', anchor: 'end' });
    });
    arrow([[200, 627], [38, 627], [38, 35], [200, 35]], { color: 'flow' });
    text(50, 66, 'response', { size: 13.5, color: 'flow' });
    box(580, 520, 160, 58, 'Provider', 'hosted or Ollama');
    arrow([[460, 549], [580, 549]], { color: 'flow' });
    arrow([[660, 520], [660, 471], [460, 471]], { color: 'spill' });
    text(668, 440, 'failed before\nthe first byte:\ntry the next', { size: 13.5, color: 'spill', anchor: 'middle' });
    box(580, 598, 160, 58, 'GET /metrics', 'off by default', { dashed: true, color: 'muted' });
    arrow([[460, 627], [580, 627]], { color: 'muted', dashed: true, head: false });
  });

diagram('routing', 760, 640, 'Capability-aware routing',
  'A direct model name goes to one provider. auto and tier names are expanded into candidates, filtered by declared capabilities and context window, and tried in list order.',
  ({ text, box, rect, arrow }) => {
    box(270, 10, 220, 46, 'model: "..."', null);
    const cols = [
      [24, 'provider/model', 'you chose: never filtered,\nnever spills'],
      [272, 'spillway/<tier>', 'that tier, in list order'],
      [520, 'auto', 'tiers in router.auto,\nfree ones first'],
    ];
    arrow([[380, 56], [380, 76]], { head: false });
    arrow([[132, 76], [628, 76]], { head: false });
    cols.forEach(([x, h, sub]) => {
      arrow([[x + 108, 76], [x + 108, 100]], { color: 'flow' });
      box(x, 100, 216, 76, h, sub);
    });
    text(132, 196, 'one call to that model', { size: 13, color: 'muted', anchor: 'middle' });
    text(614, 204, 'optional: rules or a local\nclassifier pick the tier', { size: 13, color: 'muted', anchor: 'end' });
    arrow([[380, 176], [380, 250]], { color: 'flow' });
    arrow([[628, 176], [628, 232], [380, 232]], { color: 'flow', head: false });
    box(230, 250, 300, 64, 'Read what the request needs', 'tools, vision, JSON output, rough size');
    text(24, 350, 'Example: an auto request that sends tools', { size: 14, color: 'muted' });
    rect(24, 368, 712, 180, { r: 10 });
    const rows = [
      [398, 'model A', 'declares tools', 'eligible, 1 of 2', 'flow'],
      [438, 'model B', 'declares text only', 'skipped: lacks tools', 'spill'],
      [478, 'model C', 'declares nothing', 'skipped in auto, tried in a named tier', 'spill'],
      [518, 'model D', 'tools, small context window', 'skipped: context too small', 'spill'],
    ];
    rows.forEach(([y, m, d, r, c], i) => {
      text(44, y, m, { size: 15, mono: true });
      text(146, y, d, { size: 14, color: 'muted' });
      text(716, y, r, { size: 14, color: c, anchor: 'end' });
      if (i < 3) arrow([[44, y + 20], [716, y + 20]], { color: 'muted', head: false, dashed: true });
    });
    arrow([[380, 314], [380, 368]], { color: 'flow' });
    arrow([[380, 548], [380, 584]], { color: 'flow' });
    box(200, 584, 360, 46, 'Ordered chain, no weights, no dice', null);
  });

diagram('fallback', 760, 760, 'Fallback and exhaustion',
  'For each candidate Spillway checks cooldown and circuit state, reserves budget, then calls the provider. Success and unfixable errors return to the client; retryable errors before the first byte move to the next candidate.',
  ({ text, box, rect, arrow, step }) => {
    rect(24, 12, 712, 610, { color: 'muted', dashed: true, r: 14 });
    text(40, 32, 'for each eligible candidate, in order, at most once (16 max)', { size: 13.5, color: 'muted' });
    box(230, 60, 300, 64, 'Cooling down or circuit open?', 'per provider, model or quota scope');
    box(230, 170, 300, 64, 'Is there budget for this attempt?', 'reserved before the call');
    box(230, 280, 300, 64, 'Call the provider', 'request body forwarded unchanged');
    step(1, 206, 92); step(2, 206, 202); step(3, 206, 312);
    arrow([[380, 124], [380, 170]], { color: 'flow' });
    arrow([[380, 234], [380, 280]], { color: 'flow' });
    text(392, 147, 'clear', { size: 13, color: 'muted' });
    text(392, 257, 'reserved', { size: 13, color: 'muted' });
    // one return rail: every skip and every spill goes back to step 1
    arrow([[530, 92], [712, 92]], { color: 'spill', head: false });
    arrow([[530, 202], [712, 202]], { color: 'spill', head: false });
    text(540, 76, 'yes: skip', { size: 13.5, color: 'spill' });
    text(540, 186, 'no: skip', { size: 13.5, color: 'spill' });
    arrow([[380, 344], [380, 372]], { head: false, color: 'flow' });
    arrow([[134, 372], [578, 372]], { head: false });
    arrow([[134, 372], [134, 400]], { color: 'flow' });
    arrow([[380, 372], [380, 400]], {});
    arrow([[578, 372], [578, 400]], { color: 'spill' });
    box(40, 400, 188, 72, '2xx', 'first byte commits');
    box(286, 400, 188, 72, '400 or 422', 'the request is at fault');
    box(484, 400, 188, 72, 'Spillable failure', '429 402 5xx timeout\n401 403 404, too large');
    text(134, 500, 'answer the client', { size: 14, color: 'flow', anchor: 'middle' });
    text(380, 500, 'return it as is', { size: 14, color: 'muted', anchor: 'middle' });
    text(578, 512, 'cool down what failed\n(not for too large)', { size: 13.5, color: 'muted', anchor: 'middle' });
    arrow([[672, 436], [712, 436], [712, 46], [380, 46], [380, 60]], { color: 'spill' });
    text(702, 352, 'next candidate', { size: 14, color: 'spill', anchor: 'end' });
    arrow([[380, 622], [380, 662]], {});
    text(392, 633, 'none left', { size: 13, color: 'muted' });
    box(40, 662, 216, 70, '429 + Retry-After', 'every one has a resume time');
    box(272, 662, 216, 70, '503', 'no candidate available');
    box(504, 662, 216, 70, '400', 'every one said too large');
    arrow([[380, 646], [148, 646], [148, 662]], {});
    arrow([[380, 646], [612, 646], [612, 662]], {});
    text(380, 748, 'After the first byte nothing is retried: the stream ends with an error event.', { size: 13.5, color: 'muted', anchor: 'middle' });
  });

diagram('guards', 760, 660, 'Budget reservations and circuit breaker',
  'A paid attempt moves from reserved to dispatching and ends reconciled, released or uncertain. A provider circuit is closed, open or half open with a single probe.',
  ({ text, box, arrow }) => {
    text(24, 24, 'Money: one reservation per paid attempt', { size: 17, weight: 600 });
    box(24, 96, 180, 60, 'RESERVED', 'before dispatch');
    box(290, 96, 180, 60, 'DISPATCHING', 'saved, then call');
    box(556, 56, 180, 60, 'RECONCILED', 'real usage known');
    box(556, 148, 180, 60, 'UNCERTAIN', 'stays counted');
    box(290, 232, 180, 60, 'RELEASED', 'never ran');
    arrow([[204, 126], [290, 126]], { color: 'flow' });
    arrow([[470, 116], [512, 116], [512, 86], [556, 86]], { color: 'flow' });
    arrow([[470, 136], [512, 136], [512, 178], [556, 178]], { color: 'spill' });
    arrow([[380, 156], [380, 232]], { color: 'muted' });
    arrow([[114, 156], [114, 262], [290, 262]], { color: 'muted' });
    text(392, 196, 'proven not started', { size: 13, color: 'muted' });
    text(646, 232, 'may have run,\nno usage returned', { size: 13, color: 'muted', anchor: 'middle' });
    arrow([[24, 326], [736, 326]], { color: 'muted', dashed: true, head: false });

    text(24, 358, 'Health: one circuit per provider instance, in memory', { size: 17, weight: 600 });
    box(40, 418, 180, 60, 'CLOSED', 'attempts pass');
    box(540, 418, 180, 60, 'OPEN', 'attempts skipped');
    box(290, 530, 180, 60, 'HALF_OPEN', 'one probe at a time');
    arrow([[220, 448], [540, 448]], { color: 'spill' });
    text(380, 418, '3 upstream failures, or a Retry-After\n30 s, doubling to 5 min', { size: 13, color: 'muted', anchor: 'middle' });
    arrow([[630, 478], [630, 560], [470, 560]], {});
    text(642, 520, 'cooldown ends', { size: 13, color: 'muted' });
    arrow([[290, 560], [130, 560], [130, 478]], { color: 'flow' });
    text(142, 520, 'probe succeeds', { size: 13, color: 'flow' });
    arrow([[430, 530], [430, 494], [580, 494], [580, 478]], { color: 'spill' });
    text(438, 510, 'probe fails', { size: 13, color: 'spill' });
    text(380, 626, 'Quota cooldowns are tracked separately: 429 follows Retry-After, else 15 s doubling to 10 min.\nA rejected key, payment required or missing model pauses for 15 min.', { size: 13.5, color: 'muted', anchor: 'middle' });
  });
diagram('lifecycle-narrow', 360, 696, 'Request lifecycle',
  'A client request is authenticated, decoded, planned, checked against the optional exact cache, admitted by cooldown and budget guards, dispatched to a provider, and recorded locally.',
  ({ text, box, rect, arrow, step }) => {
    box(24, 10, 220, 50, 'Your client', null);
    rect(16, 88, 342, 576, { color: 'muted', dashed: true, r: 14 });
    text(348, 108, 'one Go process, loopback', { size: 12.5, color: 'muted', anchor: 'end' });
    const rows = [[130, 'Authenticate', 'local key and Host check'], [208, 'Decode', 'one chat shape for every API'], [286, 'Plan', 'needs, filter, ordered list'], [364, 'Exact cache', 'opt-in, non-streaming'], [442, 'Admit a candidate', 'cooldown, circuit, budget'], [520, 'Dispatch', 'intent saved before the call'], [598, 'Account', 'tokens and cost, SQLite']];
    arrow([[134, 60], [134, 130]], { color: 'flow' });
    rows.forEach(([y, h, s], i) => {
      box(24, y, 220, 58, h, s);
      step(i + 1, 39, y + 14);
      if (i < 6) arrow([[134, y + 58], [134, y + 78]], { color: 'flow' });
    });
    [[159, 159, '401 or 403'], [315, 315, '400: no\ncapable model'], [393, 393, 'cache hit:\ncost 0'], [458, 455, '429 or 503:\nnone can serve']].forEach(([y, ly, label]) => {
      arrow([[244, y], [266, y]], { color: 'muted' });
      text(272, ly, label, { size: 12, color: 'muted' });
    });
    arrow([[24, 627], [7, 627], [7, 35], [24, 35]], { color: 'flow' });
    text(16, 74, 'response', { size: 12.5, color: 'flow' });
    box(272, 516, 80, 66, 'Provider', 'hosted or\nOllama');
    arrow([[244, 549], [272, 549]], { color: 'flow' });
    arrow([[312, 516], [312, 488], [244, 488]], { color: 'spill' });
    box(272, 598, 80, 58, '/metrics', 'opt-in', { dashed: true, color: 'muted' });
    arrow([[244, 627], [272, 627]], { color: 'muted', dashed: true, head: false });
    text(180, 682, 'Failed before the first byte: try the next.', { size: 13, color: 'spill', anchor: 'middle' });
  });

diagram('routing-narrow', 360, 776, 'Capability-aware routing',
  'A direct model name goes to one provider. auto and tier names are expanded into candidates, filtered by declared capabilities and context window, and tried in list order.',
  ({ text, box, rect, arrow }) => {
    box(70, 10, 220, 46, 'model: "..."', null);
    arrow([[70, 33], [8, 33], [8, 298]], { head: false });
    [120, 212, 298].forEach((y) => arrow([[8, y], [24, y]], { color: 'flow' }));
    box(24, 76, 312, 88, 'provider/model', 'you chose: never filtered,\nnever spills, one call');
    box(24, 180, 312, 64, 'spillway/<tier>', 'that tier, in list order');
    box(24, 260, 312, 76, 'auto', 'tiers in router.auto, free ones first\nrules or a classifier can pick one');
    arrow([[336, 212], [350, 212], [350, 354], [180, 354]], { color: 'flow', head: false });
    arrow([[180, 336], [180, 372]], { color: 'flow' });
    box(30, 372, 300, 64, 'Read what the request needs', 'tools, vision, JSON output, rough size');
    arrow([[180, 436], [180, 482]], { color: 'flow' });
    text(8, 459, 'Example: an auto request\nthat sends tools', { size: 13, color: 'muted' });
    rect(2, 482, 356, 214, { r: 10 });
    [['model A', 'declares tools', 'eligible, 1 of 2', 'flow'], ['model B', 'declares text only', 'skipped: lacks tools', 'spill'], ['model C', 'declares nothing', 'skipped in auto, tried in a named tier', 'spill'], ['model D', 'tools, small context window', 'skipped: context too small', 'spill']].forEach(([m, d, r, c], i) => {
      const y = 506 + i * 52;
      text(14, y, m, { size: 14, mono: true });
      text(88, y, d, { size: 13, color: 'muted' });
      text(88, y + 19, r, { size: 13, color: c });
      if (i < 3) arrow([[14, y + 34], [346, y + 34]], { color: 'muted', head: false, dashed: true });
    });
    arrow([[180, 696], [180, 722]], { color: 'flow' });
    box(30, 722, 300, 46, 'Ordered chain, no weights, no dice', null);
  });

diagram('fallback-narrow', 360, 972, 'Fallback and exhaustion',
  'For each candidate Spillway checks cooldown and circuit state, reserves budget, then calls the provider. Success and unfixable errors return to the client; retryable errors before the first byte move to the next candidate.',
  ({ text, box, rect, arrow, step }) => {
    rect(2, 4, 356, 672, { color: 'muted', dashed: true, r: 14 });
    text(14, 24, 'for each eligible candidate, once (16 max)', { size: 13, color: 'muted' });
    box(36, 66, 264, 64, 'Cooling or circuit open?', 'per provider, model or quota scope');
    box(36, 176, 264, 64, 'Budget for this attempt?', 'reserved before the call');
    box(36, 286, 264, 64, 'Call the provider', 'request body forwarded unchanged');
    step(1, 52, 82); step(2, 52, 192); step(3, 52, 302);
    arrow([[168, 130], [168, 176]], { color: 'flow' });
    arrow([[168, 240], [168, 286]], { color: 'flow' });
    arrow([[300, 98], [346, 98]], { color: 'spill', head: false });
    arrow([[300, 208], [346, 208]], { color: 'spill', head: false });
    text(306, 82, 'skip', { size: 13, color: 'spill' });
    text(306, 192, 'skip', { size: 13, color: 'spill' });
    arrow([[36, 330], [16, 330], [16, 592]], { head: false });
    arrow([[16, 408], [36, 408]], { color: 'flow' });
    arrow([[16, 492], [36, 492]], {});
    arrow([[16, 592], [36, 592]], { color: 'spill' });
    box(36, 376, 264, 64, '2xx', 'first byte commits: answer');
    box(36, 460, 264, 64, '400 or 422', 'request at fault: return as is');
    box(36, 544, 264, 96, 'Spillable failure', '429 402 5xx timeout\n401 403 404, too large\ncooled down unless too large');
    arrow([[300, 592], [346, 592], [346, 46], [168, 46], [168, 66]], { color: 'spill' });
    text(340, 660, 'next candidate', { size: 13, color: 'spill', anchor: 'end' });
    arrow([[168, 676], [168, 704], [16, 704], [16, 889]], { head: false });
    text(180, 690, 'none left', { size: 13, color: 'muted' });
    [[720, '429 + Retry-After', 'every one has a resume time'], [790, '503', 'no candidate available'], [860, '400', 'every one said too large']].forEach(([y, h, s]) => {
      arrow([[16, y + 29], [36, y + 29]], {});
      box(36, y, 264, 58, h, s);
    });
    text(180, 946, 'After the first byte nothing is retried:\nthe stream ends with an error event.', { size: 13, color: 'muted', anchor: 'middle' });
  });

diagram('guards-narrow', 360, 790, 'Budget reservations and circuit breaker',
  'A paid attempt moves from reserved to dispatching and ends reconciled, released or uncertain. A provider circuit is closed, open or half open with a single probe.',
  ({ text, box, arrow }) => {
    text(8, 20, 'Money: one reservation per paid attempt', { size: 16, weight: 600 });
    box(8, 50, 170, 56, 'RESERVED', 'before dispatch');
    box(8, 160, 170, 56, 'DISPATCHING', 'saved, then call');
    box(204, 105, 148, 56, 'RELEASED', 'never ran');
    arrow([[178, 78], [278, 78], [278, 105]], { color: 'muted' });
    arrow([[178, 188], [278, 188], [278, 161]], { color: 'muted' });
    text(278, 205, 'proven not started', { size: 12.5, color: 'muted', anchor: 'middle' });
    arrow([[93, 106], [93, 160]], { color: 'flow' });
    box(8, 270, 170, 60, 'RECONCILED', 'real usage known');
    box(188, 270, 164, 60, 'UNCERTAIN', 'stays counted');
    arrow([[93, 216], [93, 270]], { color: 'flow' });
    arrow([[93, 242], [270, 242], [270, 270]], { color: 'spill' });
    text(270, 350, 'may have run,\nno usage returned', { size: 12.5, color: 'muted', anchor: 'middle' });
    arrow([[8, 384], [352, 384]], { color: 'muted', dashed: true, head: false });
    text(8, 412, 'Health: one circuit per provider', { size: 16, weight: 600 });
    box(8, 446, 140, 60, 'CLOSED', 'attempts pass');
    box(212, 446, 140, 60, 'OPEN', 'attempts skipped');
    box(110, 586, 140, 60, 'HALF_OPEN', 'one probe');
    arrow([[148, 476], [212, 476]], { color: 'spill' });
    arrow([[320, 506], [320, 616], [250, 616]], {});
    text(314, 556, 'cooldown\nends', { size: 12.5, color: 'muted', anchor: 'end' });
    arrow([[110, 616], [40, 616], [40, 506]], { color: 'flow' });
    text(48, 556, 'probe\nsucceeds', { size: 12.5, color: 'flow' });
    arrow([[180, 586], [180, 536], [250, 536], [250, 506]], { color: 'spill' });
    text(188, 556, 'probe fails', { size: 12.5, color: 'spill' });
    text(8, 682, 'Opens after 3 upstream failures or a Retry-After,\n30 s doubling to 5 min.', { size: 13, color: 'muted' });
    text(8, 746, 'Quota cooldowns are separate: 429 follows\nRetry-After, else 15 s doubling to 10 min.\nBad key, payment or model: 15 min.', { size: 13, color: 'muted' });
  });
console.log('ok');
