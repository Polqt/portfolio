// Interaction primitives: spring, lens, cover parallax, Quick Look, context menu.
// Everything pointer-driven is gated to fine pointers and no-reduced-motion.
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const calm = matchMedia('(prefers-reduced-motion: no-preference)');
const live = () => fine.matches && calm.matches;

/** Critically damped spring on N values, rAF only while moving. */
class Spring {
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
      const v = ((this.t[i]! - this.x[i]!) * this.k - this.v[i]! * c) * dt + this.v[i]!;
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

/* Lens: one fixed element springs to the hovered target and leans 3px toward the pointer. */
function lens() {
  const el = document.body.appendChild(
    Object.assign(document.createElement('div'), { className: 'lens' }),
  );
  el.setAttribute('aria-hidden', 'true');
  let target: Element | null = null;
  // ponytail: width/height animate on one fixed, contained element, so no layout cost. Switch to scale if it ever shows in a profile.
  const sp = new Spring(
    4,
    ([x, y, w, h]) => {
      el.style.transform = `translate(${x}px,${y}px)`;
      el.style.width = `${Math.max(w ?? 0, 0)}px`;
      el.style.height = `${Math.max(h ?? 0, 0)}px`;
    },
    420,
  );
  const sel =
    'a[href]:not(.piece):not(.skip), button:not([disabled]), [data-lens]';
  const place = (e: PointerEvent) => {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    const lx = Math.max(
      -3,
      Math.min(3, ((e.clientX - (r.left + r.width / 2)) / r.width) * 6),
    );
    const ly = Math.max(
      -3,
      Math.min(3, ((e.clientY - (r.top + r.height / 2)) / r.height) * 6),
    );
    sp.to(
      [
        r.left - pad + lx,
        r.top - pad / 2 + ly,
        r.width + pad * 2,
        r.height + pad,
      ],
      !el.hasAttribute('data-on'),
    );
  };
  addEventListener(
    'pointermove',
    e => {
      if (!live() || e.pointerType !== 'mouse') return;
      const t = (e.target as Element).closest?.(sel);
      if (t && !t.closest('dialog, [popover]')) {
        target = t;
        place(e);
        el.setAttribute('data-on', '');
      } else {
        target = null;
        el.removeAttribute('data-on');
      }
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () =>
    el.removeAttribute('data-on'),
  );
  addEventListener('scroll', () => el.removeAttribute('data-on'), {
    passive: true,
  });
}

/* Live Photo: layers inside a cover drift by their data-z depth as the pointer moves. */
function parallax() {
  document.querySelectorAll<HTMLElement>('main .cv').forEach(parallaxFor);
}

/* Quick Look: Space on a focused cover, or "Quick Look" in its context menu. */
function quickLook() {
  const dlg = document.querySelector<HTMLDialogElement>('dialog.ql');
  if (!dlg) return;
  const body = dlg.querySelector<HTMLElement>('.ql-body')!;
  const cap = dlg.querySelector<HTMLElement>('.ql-cap')!;
  let src: HTMLElement | null = null;
  const flip = (from: DOMRect, to: DOMRect, out: boolean) => {
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const s = from.width / to.width;
    const a = `translate(${dx}px,${dy}px) scale(${s})`;
    return body.animate(
      {
        transform: out ? ['none', a] : [a, 'none'],
        opacity: out ? [1, 0.6] : [0.6, 1],
      },
      { duration: 260, easing: 'cubic-bezier(0.32,0.72,0,1)', fill: 'both' },
    );
  };
  const open = (a: HTMLElement, animate: boolean) => {
    const cv = a.querySelector<HTMLElement>('.cv');
    if (!cv) return;
    src = cv;
    const clone = cv.cloneNode(true) as HTMLElement;
    clone.style.viewTransitionName = '';
    clone.removeAttribute('role');
    body.replaceChildren(clone);
    cap.innerHTML = '';
    const name = Object.assign(document.createElement('span'), {
      textContent: a.dataset.name,
    });
    const line = Object.assign(document.createElement('span'), {
      className: 'muted',
      textContent: a.dataset.line,
    });
    const go = Object.assign(document.createElement('a'), {
      href: (a as HTMLAnchorElement).href,
      textContent: 'Open case study',
    });
    cap.append(name, line, go);
    dlg.showModal();
    parallaxFor(clone);
    if (animate && live())
      flip(cv.getBoundingClientRect(), body.getBoundingClientRect(), false);
  };
  const close = (animate: boolean) => {
    if (!dlg.open) return;
    const r = src?.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < innerHeight;
    if (animate && live() && onScreen) {
      const anim = flip(r, body.getBoundingClientRect(), true);
      anim.onfinish = () => dlg.close();
    } else dlg.close();
  };
  dlg.addEventListener('click', e => {
    if (e.target === dlg || (e.target as Element).closest('.cv')) close(true);
  });
  // Escape: keyboard-initiated, so no animation.
  dlg.addEventListener('cancel', () =>
    body.getAnimations().forEach(a => a.cancel()),
  );
  document.addEventListener('keydown', e => {
    const t = e.target as HTMLElement;
    if (e.key === ' ' && t.matches?.('a.piece') && !e.repeat) {
      e.preventDefault();
      open(t, false);
    }
  });
  addEventListener('ql:open', ((e: CustomEvent<HTMLElement>) =>
    open(e.detail, true)) as EventListener);
}

function parallaxFor(cv: HTMLElement) {
    const layers = [...cv.querySelectorAll<HTMLElement>('.l[data-z]')];
  const z = layers.map(l => Number(l.dataset.z));
  const sp = new Spring(
    2,
    ([x, y]) =>
      layers.forEach(
        (l, i) =>
          (l.style.translate = `${(-(x ?? 0) * z[i]!).toFixed(2)}px ${(-(y ?? 0) * z[i]!).toFixed(2)}px`),
      ),
    90,
  );
  cv.addEventListener('pointermove', e => {
    if (!live() || e.pointerType !== 'mouse') return;
    const r = cv.getBoundingClientRect();
    sp.to([
      ((e.clientX - r.left) / r.width - 0.5) * 2,
      ((e.clientY - r.top) / r.height - 0.5) * 2,
    ]);
  });
  cv.addEventListener('pointerleave', () => sp.to([0, 0]));
}

/* Context menu on a cover: right click, long-press-free, Shift+F10 / menu key also work (native contextmenu event). */
function contextMenu() {
  const m = document.querySelector<HTMLElement>('.ctxm');
  if (!m) return;
  let a: HTMLAnchorElement | null = null;
  document.addEventListener('contextmenu', e => {
    const t = (e.target as Element).closest?.(
      'a.piece',
    ) as HTMLAnchorElement | null;
    if (!t) return;
    e.preventDefault();
    a = t;
    const x = e.clientX || t.getBoundingClientRect().left + 24;
    const y = e.clientY || t.getBoundingClientRect().top + 24;
    m.style.setProperty('--x', `${Math.min(x, innerWidth - 220)}px`);
    m.style.setProperty('--y', `${Math.min(y, innerHeight - 190)}px`);
    m.showPopover();
    m.querySelector<HTMLElement>('button, a')?.focus();
  });
  m.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]');
    if (!b || !a) return;
    const act = b.dataset.do;
    m.hidePopover();
    if (act === 'ql') dispatchEvent(new CustomEvent('ql:open', { detail: a }));
    else if (act === 'open') location.href = a.href;
    else if (act === 'tab') open(a.href, '_blank', 'noopener');
    else if (act === 'copy') navigator.clipboard?.writeText(a.href);
    a.focus({ preventScroll: true });
  });
  m.addEventListener('keydown', e => {
    const items = [...m.querySelectorAll<HTMLElement>('button')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    }
  });
}

lens();
parallax();
quickLook();
contextMenu();
