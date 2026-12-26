// Ghost cursor: a second, simulated pointer that operates a demo by pressing its real controls.
// It lives inside the demo, never moves or hides the visitor's cursor, and yields to them at once.
import { calm, DUR, EASE, whileVisible } from './motion';

const HALT = Symbol('halt');

export type Ghost = {
  wait(ms: number): Promise<void>;
  /** Travel to a control inside the demo, press it, and click it. */
  click(selector: string, pause?: number): Promise<void>;
};

/**
 * Loops `reset(); script(ghost)` while the demo is on screen and nobody is using it.
 * Hover or focus pauses it. A real press hands the demo to the visitor until they press Play.
 */
export function ghost(
  root: HTMLElement,
  toggle: HTMLButtonElement,
  reset: () => void,
  script: (g: Ghost) => Promise<void>,
) {
  if (!calm.matches) return;
  const cursor = root.appendChild(document.createElement('div'));
  cursor.className = 'ghost';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML =
    '<i></i><svg viewBox="0 0 16 22"><path d="M1 1v17l4.4-4.2 3 6.9 3-1.3-3-6.8H15z"/></svg><b>agent</b>';

  let visible = false;
  let busy = false; // the visitor is hovering or has focus inside
  let off = false; // paused by button or taken over
  let run = 0; // bumping it halts the script in flight
  let looping = false;
  let at = { x: 0, y: 0 };

  const ok = () => visible && !busy && !off;
  const sync = () => {
    toggle.textContent = off ? 'Play demo' : 'Pause demo';
    root.toggleAttribute('data-playing', ok());
    cursor.classList.toggle('on', ok());
    if (!ok()) run++;
    else if (!looping) void loop();
  };

  async function loop() {
    looping = true;
    while (ok()) {
      const me = ++run;
      const alive = () => {
        if (me !== run || !ok()) throw HALT;
      };
      const wait = async (ms: number) => {
        await new Promise(r => setTimeout(r, ms));
        alive();
      };
      // Minimum-jerk travel with a slight arc; duration grows with distance, like a hand.
      const move = (x: number, y: number) =>
        new Promise<void>((done, fail) => {
          const from = { ...at };
          const dx = x - from.x;
          const dy = y - from.y;
          const d = Math.hypot(dx, dy) || 1;
          const ms = Math.min(220 + 130 * Math.log2(1 + d / 40), 800);
          const bow = Math.min(d * 0.08, 22);
          const t0 = performance.now();
          const frame = (now: number) => {
            if (me !== run) return fail(HALT);
            const p = Math.min((now - t0) / ms, 1);
            const s = p * p * p * (10 - 15 * p + 6 * p * p);
            const arc = Math.sin(Math.PI * s) * bow;
            at = {
              x: from.x + dx * s - (dy / d) * arc,
              y: from.y + dy * s + (dx / d) * arc,
            };
            cursor.style.transform = `translate(${at.x}px,${at.y}px)`;
            if (p < 1) requestAnimationFrame(frame);
            else done();
          };
          requestAnimationFrame(frame);
        });
      const api: Ghost = {
        wait,
        async click(selector, pause = 700) {
          alive();
          const el = root.querySelector<HTMLElement>(selector);
          if (!el) throw HALT;
          const r = el.getBoundingClientRect();
          const o = root.getBoundingClientRect();
          await move(
            r.left - o.left + r.width * 0.55,
            r.top - o.top + r.height * 0.6,
          );
          await wait(140);
          el.dataset.pressed = '';
          cursor.classList.add('down');
          try {
            await wait(DUR.press);
          } finally {
            delete el.dataset.pressed;
            cursor.classList.remove('down');
          }
          cursor.firstElementChild!.animate(
            [
              { opacity: 0.5, transform: 'scale(.4)' },
              { opacity: 0, transform: 'scale(1.4)' },
            ],
            { duration: 320, easing: EASE.out },
          );
          el.click();
          await wait(pause);
        },
      };
      try {
        reset();
        at = { x: root.clientWidth * 0.82, y: root.clientHeight * 0.86 };
        cursor.style.transform = `translate(${at.x}px,${at.y}px)`;
        await wait(900);
        await script(api);
        await wait(1800);
      } catch (e) {
        if (e !== HALT) throw e;
      }
    }
    looping = false;
    if (ok()) void loop();
  }

  let timer = 0;
  const yieldNow = () => {
    clearTimeout(timer);
    busy = true;
    sync();
  };
  const giveBack = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      busy = root.matches(':hover') || root.contains(document.activeElement);
      sync();
    }, 1500);
  };
  root.addEventListener('pointerenter', yieldNow);
  root.addEventListener('pointerleave', giveBack);
  root.addEventListener('focusin', yieldNow);
  root.addEventListener('focusout', giveBack);
  root.addEventListener('click', e => {
    if (!e.isTrusted) return;
    off = true;
    sync();
  });
  toggle.addEventListener('click', () => {
    off = !off;
    busy = false;
    sync();
  });
  toggle.hidden = false;
  whileVisible(root, on => ((visible = on), sync()));
}
