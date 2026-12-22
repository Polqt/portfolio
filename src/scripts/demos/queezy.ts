// One Queezy study round: a graded question, then two recall cards. Sample data.
// Swipe physics and spacing match the app (screens/study/cardSwipe.ts, study/spacing.ts).
import { calm, DUR, EASE } from '../motion';
import { ghost } from '../ghost';

const OPTIONS = ['Nucleus', 'Mitochondrion', 'Ribosome', 'Golgi apparatus'];
const RIGHT = 1;
const CARDS = [
  {
    front: 'Aorta',
    back: 'The largest artery; carries oxygenated blood from the left ventricle.',
  },
  { front: 'Osteoblast', back: 'A cell that builds new bone.' },
];
const SWIPE = 96;
const NUDGE = 10;
const WINDOW = 100;
const OUT = 160;
const coast = (v: number) => (v * 0.998) / (1 - 0.998); // v in px/ms
const tilt = (x: number) => `translateX(${x}px) rotate(${x / 24}deg)`;

export default function queezy(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('.qz')!;
  const status = root.querySelector<HTMLElement>('[role="status"]')!;
  box.innerHTML = `<div class="qz-view" data-view="quiz">
      <p class="qz-top"><span>Sample question</span><span class="qz-pill">Cell organelles</span></p>
      <p class="qz-q">Which organelle produces most of the cell's ATP?</p>
      <ul>${OPTIONS.map((o, i) => `<li><button type="button" class="qz-opt" data-o="${i}">${o}</button></li>`).join('')}</ul>
      <p class="qz-verdict"></p>
      <p class="qz-foot"><span></span><button type="button" class="qz-go" data-act="next">Next</button></p>
    </div>
    <div class="qz-view" data-view="recall">
      <p class="qz-top"><span class="qz-count"></span><button type="button" class="qz-quiet" data-act="reset">Start over</button></p>
      <div class="qz-deck"><button type="button" class="qz-card" data-act="flip"></button></div>
      <p class="qz-hint"></p>
      <p class="qz-rate"><button type="button" data-act="missed">Missed</button><button type="button" class="qz-go" data-act="got">Got it</button></p>
    </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
    box.querySelector<T>(s)!;
  const card = $<HTMLButtonElement>('.qz-card');
  const hint = $('.qz-hint');
  const rateRow = $('.qz-rate');
  let at = 0;
  let flipped = false;
  let results: string[] = [];

  const show = (view: 'quiz' | 'recall') =>
    box
      .querySelectorAll<HTMLElement>('.qz-view')
      .forEach(v => (v.inert = v.dataset.view !== view));

  function paint() {
    const done = at >= CARDS.length;
    const c = CARDS[at];
    $('.qz-count').textContent = done
      ? 'Round done'
      : `Recall card ${at + 1} of ${CARDS.length}`;
    card.textContent = done ? results.join(' ') : flipped ? c!.back : c!.front;
    card.dataset.face = done ? 'done' : flipped ? 'back' : 'front';
    card.setAttribute('aria-disabled', String(done));
    hint.textContent = done
      ? 'Missed cards return sooner.'
      : flipped
        ? 'Swipe the card, or rate it:'
        : 'Tap the card to flip it.';
    rateRow.style.visibility = flipped && !done ? '' : 'hidden';
  }

  function reset() {
    at = 0;
    flipped = false;
    results = [];
    box.querySelectorAll('.qz-leaving').forEach(n => n.remove());
    card.getAnimations().forEach(a => a.cancel());
    card.style.transform = '';
    box.querySelectorAll<HTMLElement>('.qz-opt').forEach(b => {
      delete b.dataset.mark;
      b.removeAttribute('aria-disabled');
    });
    const v = $('.qz-verdict');
    v.textContent = '';
    delete v.dataset.ok;
    $('.qz-foot').style.visibility = 'hidden';
    paint();
    show('quiz');
  }

  function pick(i: number, spoken: boolean) {
    const v = $('.qz-verdict');
    if (v.dataset.ok) return;
    const ok = i === RIGHT;
    box.querySelectorAll<HTMLElement>('.qz-opt').forEach((b, n) => {
      b.setAttribute('aria-disabled', 'true');
      if (n === i) b.dataset.mark = ok ? 'ok' : 'bad';
    });
    v.dataset.ok = String(ok);
    v.textContent = ok ? 'Correct!' : 'Not quite.';
    $('.qz-foot span').textContent = 'See page 12 of your Reviewer.';
    $('.qz-foot').style.visibility = '';
    if (spoken)
      status.textContent = `${v.textContent} See page 12 of your Reviewer.`;
  }

  function flip(animate: boolean, spoken: boolean) {
    if (at >= CARDS.length) return;
    flipped = !flipped;
    paint();
    if (spoken) status.textContent = card.textContent;
    if (!animate) return;
    card.animate(
      calm.matches
        ? [
            { transform: 'perspective(600px) rotateY(-75deg)' },
            { transform: 'perspective(600px) rotateY(0deg)' },
          ]
        : [{ opacity: 0 }, { opacity: 1 }],
      { duration: DUR.state, easing: EASE.out },
    );
  }

  // The rated card leaves as a copy, so the next one is usable before the animation ends.
  function rate(
    got: boolean,
    velocity: number,
    animate: boolean,
    spoken: boolean,
  ) {
    if (!flipped || at >= CARDS.length) return;
    const from = getComputedStyle(card).transform;
    const leaving = card.cloneNode(true) as HTMLElement;
    leaving.classList.add('qz-leaving');
    leaving.removeAttribute('data-act');
    leaving.setAttribute('aria-hidden', 'true');
    leaving.tabIndex = -1;
    card.getAnimations().forEach(a => a.cancel());
    card.style.transform = '';
    const line = `${CARDS[at]!.front}: back in ${got ? '1 day' : '15 minutes'}.`;
    results.push(line);
    at++;
    flipped = false;
    paint();
    if (spoken) status.textContent = line;
    if (!animate) return;
    card.parentElement!.append(leaving);
    const x = (got ? 1 : -1) * OUT;
    leaving
      .animate(
        calm.matches
          ? [
              { transform: from, opacity: 1 },
              { transform: tilt(x), opacity: 0 },
            ]
          : [{ opacity: 1 }, { opacity: 0 }],
        {
          duration: !calm.matches
            ? 150
            : velocity
              ? Math.min(220, Math.max(120, OUT / Math.abs(velocity)))
              : DUR.state,
          easing: EASE.out,
          fill: 'forwards',
        },
      )
      .finished.finally(() => leaving.remove());
  }

  let drag: {
    id: number;
    start: number;
    trail: [number, number][];
    moved: boolean;
  } | null = null;
  let swiped = false;
  const presentX = () => new DOMMatrix(getComputedStyle(card).transform).m41;

  card.addEventListener('pointerdown', e => {
    swiped = false;
    if (drag || !flipped || e.button !== 0) return;
    const x = presentX();
    card.getAnimations().forEach(a => a.cancel());
    card.style.transform = x ? tilt(x) : '';
    drag = {
      id: e.pointerId,
      start: e.clientX - x,
      trail: [[e.timeStamp, e.clientX]],
      moved: false,
    };
  });
  card.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.start;
    if (!drag.moved) {
      if (Math.abs(dx) < NUDGE) return;
      drag.moved = true;
      card.setPointerCapture(e.pointerId);
      card.style.transition = 'none';
    }
    drag.trail.push([e.timeStamp, e.clientX]);
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0]![0] > WINDOW)
      drag.trail.shift();
    card.style.transform = tilt(dx);
    hint.textContent =
      Math.abs(dx) > SWIPE
        ? dx > 0
          ? 'Release for Got it'
          : 'Release for Missed'
        : 'Swipe the card, or rate it:';
  });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const { start, trail, moved } = drag;
    drag = null;
    if (!moved) return;
    swiped = true;
    card.style.transition = '';
    const dx = e.clientX - start;
    const [t0, x0] = trail[0]!;
    const v = e.timeStamp - t0 > 0 ? (e.clientX - x0) / (e.timeStamp - t0) : 0;
    const rest = dx + coast(v);
    if (
      e.type === 'pointerup' &&
      Math.abs(rest) > SWIPE &&
      Math.sign(rest) === Math.sign(dx)
    )
      return rate(dx > 0, v, true, true);
    card.style.transform = '';
    hint.textContent = 'Swipe the card, or rate it:';
    if (calm.matches)
      card.animate([{ transform: tilt(dx) }, { transform: 'none' }], {
        duration: DUR.surface,
        easing: EASE.out,
      });
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);

  box.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    const keyboard = e.isTrusted && e.detail === 0; // keyboard actions do not animate
    if (b.dataset.o) return pick(Number(b.dataset.o), e.isTrusted);
    const act = b.dataset.act;
    if (act === 'next') {
      show('recall');
      if (e.isTrusted) card.focus({ preventScroll: true });
    } else if (act === 'flip') {
      if (swiped) swiped = false;
      else flip(!keyboard, e.isTrusted);
    } else if (act === 'got' || act === 'missed') {
      rate(act === 'got', 0, !keyboard, e.isTrusted);
      if (e.isTrusted) card.focus({ preventScroll: true });
    } else if (act === 'reset') {
      reset();
      if (e.isTrusted) $('.qz-opt').focus({ preventScroll: true });
    }
  });
  reset();

  ghost(
    root,
    root.parentElement!.querySelector<HTMLButtonElement>('[data-toggle]')!,
    reset,
    async g => {
      await g.click('[data-o="0"]', 2200);
      await g.click('[data-act="next"]', 900);
      await g.click('[data-act="flip"]', 1800);
      await g.click('[data-act="got"]', 900);
      await g.click('[data-act="flip"]', 1200);
      await g.click('[data-act="missed"]', 2600);
    },
  );
}
