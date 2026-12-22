// Spillway's spill rules, replayed: no network, simulated provider answers, real decisions.
import { calm, DUR, EASE } from '../motion';
import { ghost } from '../ghost';

const ANSWERS = [
  { key: '200', label: '200 streams' },
  { key: '429', label: '429 rate limit' },
  { key: '402', label: '402 payment' },
  { key: '500', label: '500 error' },
  { key: '400', label: '400 bad request' },
  { key: 'drop', label: 'drops mid-stream' },
];
const NAMES = ['First choice', 'Second', 'Third'];

export default function spillway(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('.sw')!;
  const status = root.querySelector<HTMLElement>('[role="status"]')!;
  box.innerHTML = `<button type="button" class="rough send" data-act="send">Send request</button>
    <div class="route"><i class="token" aria-hidden="true"></i><ol>${NAMES.map(
      (n, i) =>
        `<li class="rough"><span class="who">${n}</span><button type="button" class="ans" data-act="o${i}"></button><span class="note"></span></li>`,
    ).join('')}</ol></div>
    <p class="out-line"></p>
    <button type="button" class="link again" data-act="reset">Clear cooldowns</button>`;

  const rows = [...box.querySelectorAll('li')];
  const token = box.querySelector<HTMLElement>('.token')!;
  const out = box.querySelector<HTMLElement>('.out-line')!;
  let answer = [0, 0, 0];
  let until = [0, 0, 0];
  let fails = [0, 0, 0];
  let seq = 0;

  const labels = () =>
    rows.forEach((li, i) => {
      const b = li.querySelector('button')!;
      b.textContent = ANSWERS[answer[i]!]!.label;
      b.setAttribute(
        'aria-label',
        `${NAMES[i]} answers: ${b.textContent}. Change`,
      );
    });
  const note = (i: number, text: string, tone = '') => {
    rows[i]!.querySelector('.note')!.textContent = text;
    rows[i]!.dataset.tone = tone;
  };
  const clearRun = () => {
    seq++;
    token.getAnimations().forEach(a => a.cancel());
    token.classList.remove('on');
    rows.forEach((_, i) => note(i, ''));
    out.textContent = 'Your app is waiting to send.';
  };
  const reset = () => {
    answer = [0, 0, 0];
    until = [0, 0, 0];
    fails = [0, 0, 0];
    labels();
    clearRun();
  };

  async function travel(i: number) {
    if (!calm.matches) return;
    const y = rows[i]!.offsetTop + rows[i]!.offsetHeight / 2;
    // Start wherever the token is now, so a second Send redirects it instead of teleporting.
    const from = token.classList.contains('on')
      ? getComputedStyle(token).transform
      : 'translateY(0px)';
    token.getAnimations().forEach(a => a.cancel());
    token.classList.add('on');
    await token
      .animate([{ transform: from }, { transform: `translateY(${y}px)` }], {
        duration: DUR.surface * 1.5,
        easing: EASE.inOut,
        fill: 'forwards',
      })
      .finished.catch(() => {});
  }

  async function send(spoken: boolean) {
    clearRun();
    const mine = seq;
    const say = (text: string) => {
      out.textContent = text;
      if (spoken) status.textContent = text;
    };
    say('Request sent to spillway.');
    for (let i = 0; i < 3; i++) {
      const cooling = Math.ceil((until[i]! - Date.now()) / 1000);
      if (cooling > 0) {
        note(i, `skipped, cooling ${cooling}s`, 'skip');
        continue;
      }
      await travel(i);
      if (mine !== seq) return;
      const a = ANSWERS[answer[i]!]!.key;
      if (a === '200') {
        fails[i] = 0;
        note(i, 'streaming', 'ok');
        return say(
          `Your app receives 200, streamed by the ${NAMES[i]!.toLowerCase()} provider.`,
        );
      }
      if (a === '400') {
        note(i, 'returned as is', 'bad');
        return say(
          'Your app receives the 400. A bad request is not retried elsewhere.',
        );
      }
      if (a === 'drop') {
        note(i, 'broke after first byte', 'bad');
        return say(
          'The stream ends with an error event. Nothing is retried after the first byte.',
        );
      }
      if (a === '429') until[i] = Date.now() + 15_000;
      if (a === '402') until[i] = Date.now() + 900_000;
      if (a === '500' && ++fails[i]! >= 3) until[i] = Date.now() + 30_000;
      note(i, `${a}, spills over`, 'spill');
    }
    // Every candidate has a resume time: tell the client when to come back. Otherwise, none is available.
    say(
      until.every(t => t > Date.now())
        ? 'Your app receives 429 with Retry-After: every provider is cooling down.'
        : 'Your app receives 503: no provider is available.',
    );
  }

  box.addEventListener('click', e => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')
      ?.dataset.act;
    if (!act) return;
    if (act === 'send') void send(e.isTrusted);
    else if (act === 'reset') reset();
    else {
      const i = Number(act[1]);
      answer[i] = (answer[i]! + 1) % ANSWERS.length;
      labels();
    }
  });
  reset();

  ghost(
    root,
    root.parentElement!.querySelector<HTMLButtonElement>('[data-toggle]')!,
    reset,
    async g => {
      await g.click('[data-act="send"]', 2200);
      await g.click('[data-act="o0"]', 700);
      await g.click('[data-act="send"]', 2600);
      await g.click('[data-act="send"]', 2400);
      await g.click('[data-act="o1"]', 700);
      await g.click('[data-act="send"]', 2800);
    },
  );
}
