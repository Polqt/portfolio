// One Wobbl chain, replayed: write, draw, describe, reveal.
// The strokes are the ones drawn in the local game behind this article's screenshots;
// rendering, pacing and colours follow Wobbl's draw.ts and pacing.ts.
import { ghost } from '../ghost';
import { calm, whileVisible } from '../motion';

type Pt = [number, number];
type Stroke = [color: keyof typeof INK, points: Pt[]];

const INK = {
  red: '#d32f2f',
  orange: '#ed7500',
  blue: '#1769cf',
  purple: '#773cb5',
  brown: '#80482f',
  green: '#168445',
};
const W = 1024;
const H = 768;

const ring = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from = 0,
  to = 6.35,
): Pt[] =>
  Array.from({ length: 28 }, (_, i) => {
    const a = from + ((to - from) * i) / 27;
    return [
      cx + Math.cos(a) * rx + Math.sin(i * 2.1) * 0.004,
      cy + Math.sin(a) * ry + Math.cos(i * 1.7) * 0.004,
    ];
  });
const line = (...p: Pt[]) => p;

const CHAINS: { wrote: string; read: string; art: Stroke[] }[] = [
  {
    wrote: 'A duck who became a wizard',
    read: 'A goose casting a very serious spell',
    art: [
      ['orange', ring(0.44, 0.68, 0.2, 0.15)],
      ['orange', ring(0.56, 0.46, 0.11, 0.12)],
      ['red', line([0.65, 0.46], [0.77, 0.49], [0.65, 0.53])],
      ['brown', ring(0.59, 0.43, 0.012, 0.016)],
      [
        'purple',
        line(
          [0.45, 0.37],
          [0.56, 0.09],
          [0.64, 0.2],
          [0.68, 0.37],
          [0.45, 0.37],
        ),
      ],
      ['purple', line([0.41, 0.38], [0.73, 0.37])],
      ['brown', line([0.66, 0.72], [0.83, 0.38])],
      ['blue', line([0.83, 0.38], [0.83, 0.28])],
      ['blue', line([0.78, 0.33], [0.89, 0.33])],
      ['blue', line([0.79, 0.29], [0.87, 0.37])],
      ['orange', line([0.32, 0.66], [0.4, 0.73], [0.5, 0.67])],
      ['red', line([0.38, 0.83], [0.36, 0.9], [0.42, 0.9])],
      ['red', line([0.51, 0.83], [0.51, 0.9], [0.57, 0.9])],
    ],
  },
  {
    wrote: 'The moon learning to swim',
    read: 'The sun trying out a swim ring',
    art: [
      ['orange', ring(0.5, 0.42, 0.17, 0.22)],
      ['brown', ring(0.45, 0.38, 0.014, 0.02)],
      ['brown', ring(0.56, 0.38, 0.014, 0.02)],
      ['red', ring(0.505, 0.47, 0.05, 0.05, 0.2, 2.9)],
      ['red', ring(0.5, 0.62, 0.24, 0.08)],
      ['orange', line([0.33, 0.48], [0.2, 0.36])],
      ['orange', line([0.67, 0.48], [0.8, 0.32])],
      [
        'blue',
        line(
          [0.08, 0.68],
          [0.18, 0.63],
          [0.28, 0.69],
          [0.38, 0.64],
          [0.48, 0.7],
          [0.58, 0.64],
          [0.68, 0.69],
          [0.78, 0.63],
          [0.92, 0.68],
        ),
      ],
      [
        'blue',
        line(
          [0.12, 0.8],
          [0.24, 0.75],
          [0.36, 0.81],
          [0.48, 0.76],
          [0.6, 0.82],
          [0.72, 0.76],
          [0.88, 0.8],
        ),
      ],
      ['green', ring(0.83, 0.52, 0.014, 0.02)],
      ['green', ring(0.88, 0.45, 0.01, 0.014)],
    ],
  },
];

/** Paint the first `t` (0..1) of a drawing by point count; returns the pen tip. */
function paint(ctx: CanvasRenderingContext2D, art: Stroke[], t: number) {
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, W, H);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  let left = Math.floor(art.reduce((n, s) => n + s[1].length, 0) * t);
  let tip: { x: number; y: number; ink: string } | undefined;
  for (const [color, all] of art) {
    if (left <= 0) break;
    const p = all.slice(0, left).map(([x, y]): Pt => [x * W, y * H]);
    left -= p.length;
    ctx.strokeStyle = INK[color];
    ctx.beginPath();
    ctx.moveTo(...p[0]!);
    // Curves through stroke midpoints, as Wobbl renders them.
    for (let i = 1; i < p.length - 1; i++) {
      const [x, y] = p[i]!;
      const [nx, ny] = p[i + 1]!;
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    const [lx, ly] = p[p.length - 1]!;
    ctx.lineTo(lx, ly);
    ctx.stroke();
    tip = { x: lx / W, y: ly / H, ink: INK[color] };
  }
  return tip;
}

// Label on the sentence before and after the reveal, button that leaves each step.
const NEXT = [
  'Pass it to Bo',
  'Pass it to Cy',
  'Reveal the chain',
  'Next chain',
];

export default function wobbl(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('.wb')!;
  box.innerHTML = `
    <p class="wb-row" data-row="write"><small></small><span></span></p>
    <div class="wb-row" data-row="draw">
      <small>Bo draws it</small>
      <div class="wb-frame" role="img"><canvas width="${W}" height="${H}" aria-hidden="true"></canvas><i class="wb-pen" aria-hidden="true"></i></div>
      <input type="range" class="wb-scrub" min="0" max="1000" value="0" aria-label="Drawing progress">
    </div>
    <p class="wb-row" data-row="read"><small></small><span></span></p>
    <p class="wb-foot">
      <button type="button" class="wb-next" data-act="next"></button>
      <button type="button" class="wb-again" data-act="again">Watch again</button>
    </p>`;
  const $ = <T extends Element = HTMLElement>(s: string) =>
    box.querySelector<T>(s)!;
  const ctx = $<HTMLCanvasElement>('canvas').getContext('2d')!;
  const frame = $('.wb-frame');
  const pen = $('.wb-pen');
  const scrub = $<HTMLInputElement>('.wb-scrub');
  const status = root.querySelector('.sr')!;

  let chain = 0;
  let step = 0;
  let raf = 0;

  function draw(t: number, penDown = false) {
    const tip = paint(ctx, CHAINS[chain]!.art, t);
    scrub.value = String(Math.round(t * 1000));
    pen.hidden = !penDown || !tip;
    if (tip && penDown) {
      pen.style.translate = `${tip.x * frame.clientWidth}px ${tip.y * frame.clientHeight}px`;
      pen.style.background = tip.ink;
    }
  }

  function stop(t?: number) {
    cancelAnimationFrame(raf);
    raf = 0;
    if (t !== undefined) draw(t);
  }

  function replay() {
    stop();
    if (!calm.matches) return draw(1);
    const points = CHAINS[chain]!.art.reduce((n, s) => n + s[1].length, 0);
    const ms = Math.min(5200, Math.max(1800, 1200 + points * 7));
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      draw(t * t * (3 - 2 * t), t < 1);
      raf = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    draw(0);
    raf = requestAnimationFrame(tick);
  }

  function show(next: number) {
    step = next;
    const c = CHAINS[chain]!;
    const revealed = step === 3;
    box.dataset.step = String(step);
    $('[data-row="write"] small').textContent = revealed
      ? 'Started as'
      : 'Ada writes';
    $('[data-row="write"] span').textContent = c.wrote;
    $('[data-row="read"] small').textContent = revealed
      ? 'Ended as'
      : 'Cy describes the drawing';
    $('[data-row="read"] span').textContent = c.read;
    frame.setAttribute('aria-label', `Bo's drawing for "${c.wrote}"`);
    $('.wb-next').textContent = NEXT[step]!;
    scrub.disabled = step === 0;
    if (step === 0) stop(0);
    else if (step > 1) stop(1);
  }

  function reset() {
    chain = 0;
    show(0);
  }

  box.addEventListener('click', e => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')
      ?.dataset.act;
    if (!act) return;
    const keyboard = e.isTrusted && e.detail === 0;
    box.toggleAttribute('data-instant', keyboard);
    if (act === 'again') return keyboard ? stop(1) : replay();
    if (step === 3) chain = (chain + 1) % CHAINS.length;
    show((step + 1) % 4);
    if (step === 1) keyboard ? stop(1) : replay();
    if (e.isTrusted) {
      const c = CHAINS[chain]!;
      status.textContent = [
        `Ada writes: ${c.wrote}`,
        'Bo draws it.',
        `Cy describes the drawing: ${c.read}`,
        `Started as ${c.wrote}. Ended as ${c.read}.`,
      ][step]!;
    }
  });
  // Grabbing the scrubber takes the pen over from wherever the replay is.
  scrub.addEventListener('pointerdown', () => stop());
  scrub.addEventListener('input', () => {
    stop();
    draw(Number(scrub.value) / 1000);
  });
  whileVisible(
    root,
    on => {
      if (!on && raf) stop(1);
    },
    0.1,
  );
  reset();

  ghost(
    root,
    root.parentElement!.querySelector<HTMLButtonElement>('[data-toggle]')!,
    reset,
    async g => {
      await g.wait(900);
      await g.click('[data-act="next"]', 4200);
      await g.click('[data-act="next"]', 2000);
      await g.click('[data-act="next"]', 3600);
    },
  );
}
