// Interaction primitives: spring, lens, cover parallax, Quick Look, peek, context menu.
// Everything pointer-driven is gated to fine pointers and no-reduced-motion.
import { calm, DUR, EASE, fine, live, Spring } from './motion';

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
    'a[href]:not(.skip, [data-light]), button:not([disabled]), [data-lens]';
  let down = false;
  const place = (e: PointerEvent) => {
    if (!target) return;
    const r = target.getBoundingClientRect();
    // Pressing draws the lens in around the target.
    const pad = down ? 2 : 6;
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
      // A link that wraps has no single box for the lens to take.
      if (t && !t.closest('dialog, [popover]') && t.getClientRects().length === 1) {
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
  const press = (on: boolean) => (e: PointerEvent) => {
    down = on;
    if (live() && el.hasAttribute('data-on')) place(e);
  };
  addEventListener('pointerdown', press(true), { passive: true });
  addEventListener('pointerup', press(false), { passive: true });
  addEventListener('pointercancel', press(false), { passive: true });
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

/* A project row carries its cover in a <template>, so the text-only index loads no imagery until asked. */
const coverOf = (a: Element) => {
  const cv = a.querySelector('template')?.content.querySelector('.cv');
  return cv ? document.importNode(cv as HTMLElement, true) : null;
};

const coverName = (a: HTMLAnchorElement) => `cover-${a.pathname.replace(/\/$/, '').split('/').pop()}`;

/* Quick Look: Space on a focused project, or "Quick Look" in its context menu. */
function quickLook() {
  const dlg = document.querySelector<HTMLDialogElement>('dialog.ql');
  if (!dlg) return;
  const body = dlg.querySelector<HTMLElement>('.ql-body')!;
  const cap = dlg.querySelector<HTMLElement>('.ql-cap')!;
  let src: HTMLElement | null = null;
  // One animation, grown out of the row that asked. Closing reverses it from wherever it is.
  let anim: Animation | null = null;
  const zoom = () => {
    const r = src!.getBoundingClientRect();
    const d = dlg.getBoundingClientRect();
    dlg.style.transformOrigin = `${r.left + r.width / 2 - d.left}px ${r.top + r.height / 2 - d.top}px`;
    return dlg.animate(
      [{ transform: 'scale(0.95)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: DUR.surface, easing: EASE.out, fill: 'both' },
    );
  };

  // Touch: the same dialog as a sheet. One spring holds its offset, so it can be caught at any moment.
  let tall = 1;
  let leaving = false;
  let scrim: Animation | null = null;
  const sheet = new Spring(
    1,
    ([y]) => {
      dlg.style.transform = `translateY(${y}px)`;
      if (scrim) scrim.currentTime = 1 - Math.min(Math.max(y! / tall, 0), 1);
      if (leaving && y! >= tall) dlg.close();
    },
    440,
  );
  const hold = () => {
    cancelAnimationFrame(sheet.raf);
    sheet.raf = 0;
    leaving = false;
    // With reduced motion the way out is a fade, and catching the sheet calls that off too.
    anim?.cancel();
    anim = null;
  };
  // The part hanging below the screen edge is only there for pulling up. `y` is how far it is already down.
  const measure = (y: number) => {
    tall = innerHeight - dlg.getBoundingClientRect().top + y;
    dlg.toggleAttribute('data-scrolls', dlg.scrollHeight > dlg.clientHeight + 1);
  };
  // One fade at a time, from whatever is on screen: an older one left running would still close the sheet.
  const fade = (to: 0 | 1, from = getComputedStyle(dlg).opacity) => {
    anim?.cancel();
    return (anim = dlg.animate({ opacity: [from, String(to)] }, { duration: DUR.state, easing: 'ease', fill: 'both' }));
  };
  const rise = () => {
    measure(0);
    scrim = dlg.animate({ opacity: [0, 1] }, { duration: 1, fill: 'both', pseudoElement: '::backdrop' });
    scrim.pause();
    sheet.to([calm.matches ? tall : 0], true);
    if (calm.matches) sheet.to([0]);
    else fade(1, '0');
  };
  const settle = (away: boolean) => {
    leaving = away && calm.matches;
    // Aim past the edge so it leaves at speed instead of easing into the last pixels.
    if (calm.matches) sheet.to([away ? tall + 80 : 0]);
    else if (away) fade(0).onfinish = () => dlg.close();
    else sheet.to([0], true);
  };
  addEventListener('resize', () => {
    if (!dlg.open || !dlg.classList.contains('sheet')) return;
    measure(sheet.x[0]!);
    if (leaving) sheet.to([tall + 80]);
  });
  const dragSheet = () => {
    let id = -1;
    let moved = false;
    let from = 0;
    let trail: { y: number; t: number }[] = [];
    dlg.addEventListener('pointerdown', e => {
      if (id >= 0 || !dlg.classList.contains('sheet') || e.clientY < dlg.getBoundingClientRect().top) return;
      if (dlg.hasAttribute('data-scrolls') && !(e.target as Element).closest('.ql-grab')) return;
      id = e.pointerId;
      moved = false;
      hold();
      from = e.clientY - sheet.x[0]!;
      trail = [{ y: e.clientY, t: e.timeStamp }];
    });
    dlg.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!moved) {
        const d = e.clientY - trail[0]!.y;
        if (Math.abs(d) < 8) return;
        moved = true;
        // Start from here, so crossing the threshold is not a jump.
        from += d;
        dlg.setPointerCapture(id);
      }
      trail = [...trail.filter(p => e.timeStamp - p.t < 100), { y: e.clientY, t: e.timeStamp }];
      const y = e.clientY - from;
      sheet.to([y < 0 ? (y * tall * 0.55) / (tall - 0.55 * y) : y], true);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      const recent = trail.filter(p => e.timeStamp - p.t < 100);
      const a = recent[0];
      const b = recent.at(-1);
      const v = moved && a && b && b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
      sheet.v[0] = v;
      // Where the throw would come to rest, at normal scroll deceleration. Moving up always means stay.
      settle(e.type === 'pointerup' && v >= 0 && sheet.x[0]! + v * 0.499 > tall / 2);
    };
    dlg.addEventListener('pointerup', release);
    dlg.addEventListener('pointercancel', release);
    dlg.querySelector('.ql-grab')!.addEventListener('click', () => settle(true));
    dlg.addEventListener('close', () => {
      hold();
      id = -1;
      scrim?.cancel();
      scrim = null;
      dlg.style.transform = '';
    });
  };
  dragSheet();

  const open = (a: HTMLAnchorElement, animate: boolean, touch = animate && !fine.matches) => {
    const clone = coverOf(a);
    if (!clone) return;
    src = a;
    body.replaceChildren(clone);
    const read = Object.assign(document.createElement('a'), { href: a.href, textContent: 'Read the story' });
    // The cover carries over into the story's hero.
    read.addEventListener('click', () => (clone.style.viewTransitionName = coverName(a)));
    cap.replaceChildren(
      Object.assign(document.createElement('span'), { textContent: a.dataset.name }),
      Object.assign(document.createElement('span'), { className: 'muted', textContent: a.dataset.line }),
      read,
    );
    dlg.classList.toggle('sheet', touch);
    dlg.showModal();
    parallaxFor(clone);
    if (touch) rise();
    else if (animate && live()) anim = zoom();
  };
  const close = () => {
    if (!dlg.open) return;
    if (dlg.classList.contains('sheet')) return settle(true);
    if (!live() || !src) return dlg.close();
    if (!anim) {
      anim = zoom();
      anim.finish();
    }
    anim.onfinish = () => dlg.close();
    anim.playbackRate = -1.5;
    anim.play();
  };
  dlg.addEventListener('close', () => {
    anim?.cancel();
    anim = null;
  });
  dlg.addEventListener('click', e => {
    const t = e.target as Element;
    if (dlg.classList.contains('sheet')) {
      if (e.detail && e.clientY < dlg.getBoundingClientRect().top) close();
    } else if (t === dlg || t.closest('.cv')) close();
  });
  // No hover to preview with, so a tap shows the cover first, also on a laptop with a touch screen.
  // Without script it is a plain link.
  document.addEventListener('click', e => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.piece');
    const tap = !fine.matches || (e as PointerEvent).pointerType === 'touch';
    if (!a || !tap || !e.detail || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(a, true, true);
  });
  // Escape and Space are keyboard-initiated, so no animation.
  document.addEventListener('keydown', e => {
    const t = e.target as HTMLAnchorElement;
    if (e.key === ' ' && t.matches?.('a.piece') && !e.repeat) {
      e.preventDefault();
      open(t, false);
    }
  });
  addEventListener('ql:open', ((e: CustomEvent<HTMLAnchorElement>) =>
    open(e.detail, true)) as EventListener);
}

/* Peek: rest the pointer on a project and its cover appears in the margin. Instant while moving between rows. */
function peek() {
  const rows = document.querySelectorAll<HTMLAnchorElement>('a.piece');
  if (!rows.length) return;
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'peek' }));
  el.setAttribute('aria-hidden', 'true');
  let timer = 0;
  const hide = () => {
    clearTimeout(timer);
    el.removeAttribute('data-on');
  };
  const show = (a: HTMLAnchorElement) => {
    const r = a.getBoundingClientRect();
    const left = r.right + 40;
    const clone = coverOf(a);
    // Only where the margin can hold it.
    if (!clone || left + 320 > innerWidth) return;
    el.replaceChildren(clone);
    el.style.left = `${left}px`;
    el.style.top = `${Math.max(16, Math.min(r.top + r.height / 2 - 100, innerHeight - 260))}px`;
    el.setAttribute('data-on', '');
  };
  rows.forEach(a => {
    a.addEventListener('pointerenter', e => {
      if (!fine.matches || e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      if (el.hasAttribute('data-on')) show(a);
      else timer = window.setTimeout(show, 450, a);
    });
    a.addEventListener('pointerleave', () => {
      clearTimeout(timer);
      // Long enough to cross into the next row without flicker.
      timer = window.setTimeout(hide, 80);
    });
  });
  rows.forEach(a =>
    // Pressed before the preview had time to appear: bring it now, so there is something to grow.
    a.addEventListener('pointerdown', e => {
      if (!fine.matches || e.pointerType !== 'mouse' || e.button !== 0) return;
      clearTimeout(timer);
      if (!el.hasAttribute('data-on')) show(a);
    }),
  );
  rows.forEach(a =>
    a.addEventListener('click', e => {
      const cv = el.querySelector<HTMLElement>('.cv');
      if (cv && el.hasAttribute('data-on') && !(e.metaKey || e.ctrlKey || e.shiftKey))
        cv.style.viewTransitionName = coverName(a);
    }),
  );
  // A plain press on a row keeps the preview, so it can travel to the story.
  addEventListener(
    'pointerdown',
    e => {
      if (e.button !== 0 || !(e.target as Element).closest('a.piece')) hide();
    },
    { passive: true, capture: true },
  );
  for (const type of ['contextmenu', 'keydown', 'scroll'])
    addEventListener(type, hide, { passive: true, capture: true });
  // Coming back through the history cache must not leave a named preview behind.
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    hide();
    el.replaceChildren();
  });
  // The way back is the way in: the story's cover shrinks to its row, then leaves.
  // ponytail: only when the page comes from the history cache; a fresh load reveals before this runs.
  addEventListener('pagereveal', e => {
    // TypeScript's DOM types do not have the Navigation API yet.
    const nav = (window as { navigation?: { activation?: { from?: { url: string | null } } } }).navigation;
    const from = e.viewTransition && nav?.activation?.from?.url;
    const a = from && [...rows].find(r => r.href === from);
    if (!a || !fine.matches) return;
    const r = a.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    show(a);
    const cv = el.querySelector<HTMLElement>('.cv');
    if (!cv) return;
    cv.style.viewTransitionName = coverName(a);
    void e.viewTransition!.finished.then(() => {
      cv.style.viewTransitionName = '';
      if (!a.matches(':hover')) hide();
    });
  });
}

/** "200 milliseconds", felt: every other press answers late by exactly that much. */
function lateness() {
  const btn = document.querySelector<HTMLButtonElement>('.ms button');
  if (!btn) return;
  const tip = btn.nextElementSibling as HTMLElement;
  let late = true;
  let timer = 0;
  const answer = (was: boolean) => {
    clearTimeout(timer);
    tip.textContent = was ? 'That was 200 ms late. Press again.' : 'That was on time.';
    // Keep it on screen wherever the phrase happened to wrap.
    tip.style.translate = '';
    const r = tip.getBoundingClientRect();
    tip.style.translate = `${Math.min(0, innerWidth - 16 - r.right)}px 0`;
    btn.dataset.hit = '';
    tip.dataset.on = '';
    timer = window.setTimeout(() => {
      delete btn.dataset.hit;
      timer = window.setTimeout(() => delete tip.dataset.on, 2400);
    }, 140);
  };
  const press = () => {
    clearTimeout(timer);
    delete btn.dataset.hit;
    const was = late;
    late = !late;
    // Not kept in `timer`: a second press must not cancel an answer already on its way.
    if (was) setTimeout(answer, 200, true);
    else answer(false);
  };
  btn.addEventListener('pointerdown', e => e.button === 0 && press());
  // Keyboard and assistive technology clicks have no pointer press before them.
  btn.addEventListener('click', e => e.detail === 0 && press());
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

/* Light: follows the pointer over artwork and catches the card's edge.
   Spotlight (Motion Primitives) and Magic Card (Magic UI), on this site's spring. See components/ui/LICENSES.md. */
function light() {
  document.querySelectorAll<HTMLElement>('[data-light]').forEach(host => {
    const [edge, sheen] = ['edge', 'sheen'].map(c => {
      const el = Object.assign(document.createElement('span'), { className: `light ${c}` });
      el.setAttribute('aria-hidden', 'true');
      return el;
    }) as [HTMLElement, HTMLElement];
    host.prepend(edge);
    host.append(sheen);
    const sp = new Spring(2, ([x, y]) => {
      edge.style.transform = sheen.style.transform = `translate(${x}px,${y}px)`;
    });
    const off = () => host.removeAttribute('data-lit');
    host.addEventListener('pointermove', e => {
      if (!live() || e.pointerType !== 'mouse') return;
      const r = host.getBoundingClientRect();
      // It turns on where the pointer came in, then follows.
      sp.to([e.clientX - r.left, e.clientY - r.top], !host.hasAttribute('data-lit'));
      host.setAttribute('data-lit', '');
    });
    host.addEventListener('pointerleave', off);
    host.addEventListener('pointercancel', off);
  });
}

/* Context menu on a project: right click, long-press-free, Shift+F10 / menu key also work (native contextmenu event). */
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

/* Expand: a story image grows from where it sits, and returns there. */
function expand() {
  const imgs = [...document.querySelectorAll<HTMLImageElement>('.story .fig img')].filter(img => {
    const w = Number(img.getAttribute('width'));
    const h = Number(img.getAttribute('height'));
    // Only where the viewport can show it meaningfully larger than the column does.
    return w && h && w * Math.min((innerWidth - 32) / w, (innerHeight - 32) / h, 1) > img.clientWidth * 1.2;
  });
  if (!imgs.length) return;
  const dlg = document.body.appendChild(Object.assign(document.createElement('dialog'), { className: 'zm' }));
  let src: HTMLImageElement | null = null;
  let anim: Animation | null = null;
  const open = (img: HTMLImageElement, animate: boolean) => {
    const big = img.cloneNode() as HTMLImageElement;
    for (const at of ['role', 'tabindex', 'aria-label', 'class', 'style']) big.removeAttribute(at);
    big.loading = 'eager';
    big.sizes = '100vw';
    // Sized from the known dimensions, so it is right before the larger file arrives.
    const w = Number(img.getAttribute('width'));
    const h = Number(img.getAttribute('height'));
    big.style.width = `min(100vw - 2rem, (100dvh - 2rem) * ${w / h}, ${w}px)`;
    big.style.aspectRatio = `${w} / ${h}`;
    // The copy already on the page stands in until then.
    big.style.background = `url("${img.currentSrc}") center / cover`;
    src = img;
    dlg.setAttribute('aria-label', img.alt);
    dlg.replaceChildren(big);
    const from = img.getBoundingClientRect();
    dlg.showModal();
    const to = big.getBoundingClientRect();
    img.style.opacity = '0'; // not visibility: the dialog hands focus back to it on close
    if (animate && calm.matches)
      anim = big.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transform: 'none' },
        ],
        { duration: DUR.surface, easing: EASE.drawer, fill: 'both' },
      );
  };
  const close = () => {
    if (!anim || !calm.matches) return dlg.close();
    anim.onfinish = () => dlg.close();
    anim.playbackRate = anim.playbackRate < 0 ? 1 : -1.2;
    anim.play();
  };
  dlg.addEventListener('close', () => {
    anim?.cancel();
    anim = null;
    if (src) src.style.opacity = '';
  });
  dlg.addEventListener('click', close);
  // The page holds still underneath, so the image has somewhere to return to. Pinch still zooms.
  dlg.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  dlg.addEventListener('touchmove', e => e.touches.length === 1 && e.preventDefault(), { passive: false });
  imgs.forEach(img => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `Enlarge image: ${img.alt}`);
    img.addEventListener('click', () => open(img, true));
    img.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      open(img, false);
    });
  });
}

lens();
expand();
parallax();
light();
quickLook();
lateness();
peek();
contextMenu();
