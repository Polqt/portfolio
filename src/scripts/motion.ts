// Shared motion primitives. One set of curves, durations and springs for the whole site.
export const fine = matchMedia('(hover: hover) and (pointer: fine)');
export const calm = matchMedia('(prefers-reduced-motion: no-preference)');
export const live = () => fine.matches && calm.matches;

export const EASE = {
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  inOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
  drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
};
/** ms: press feedback, small state change, surface morph or modal. */
export const DUR = { press: 120, state: 180, surface: 240 };

/** Critically damped spring on N values, rAF only while moving. Retargets keep velocity. */
export class Spring {
  v: number[];
  x: number[];
  t: number[];
  raf = 0;
  last = 0;
  constructor(
    n: number,
    private apply: (x: number[]) => void,
    private k = 260,
  ) {
    this.x = Array(n).fill(0);
    this.v = Array(n).fill(0);
    this.t = Array(n).fill(0);
  }
  to(t: number[], snap = false) {
    this.t = t;
    if (snap) {
      this.x = [...t];
      this.v.fill(0);
      this.apply(this.x);
      return;
    }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }
  tick = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, 0.032);
    this.last = now;
    const c = 2 * Math.sqrt(this.k);
    let still = true;
    for (let i = 0; i < this.x.length; i++) {
      const v =
        ((this.t[i]! - this.x[i]!) * this.k - this.v[i]! * c) * dt + this.v[i]!;
      this.v[i] = v;
      this.x[i]! += v * dt;
      if (Math.abs(v) > 0.05 || Math.abs(this.t[i]! - this.x[i]!) > 0.05)
        still = false;
    }
    if (still) {
      this.x = [...this.t];
      this.raf = 0;
    } else this.raf = requestAnimationFrame(this.tick);
    this.apply(this.x);
  };
}

/** Calls back with true while the element is on screen and the tab is visible. */
export function whileVisible(
  el: Element,
  cb: (on: boolean) => void,
  threshold = 0.5,
) {
  let seen = false;
  let was = false;
  const emit = () => {
    const on = seen && !document.hidden;
    if (on !== was) cb((was = on));
  };
  new IntersectionObserver(([e]) => ((seen = !!e?.isIntersecting), emit()), {
    threshold,
  }).observe(el);
  document.addEventListener('visibilitychange', emit);
}
