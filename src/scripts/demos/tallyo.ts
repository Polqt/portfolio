// The Tallyo island, recreated from ChronoIsland.svelte: same modes, controls and labels. Sample data.
import { ghost } from '../ghost';
import { calm, DUR, EASE, whileVisible } from '../motion';

const JOBS = [
  { name: 'Studio retainer', hours: '18.7h', fill: 6 },
  { name: 'Northwind app', hours: '6.1h', fill: 5 },
  { name: 'Fieldnotes site', hours: '3.0h', fill: 4 },
];
const SLOTS = '...wwwwwwwWwwrwwwwwWrrwwwwwW....f....';

type State = {
  view: 'compact' | 'open' | 'jobs' | 'quiet';
  run: 'idle' | 'running' | 'paused' | 'break';
  job: number;
  secs: number;
  left: number;
  rest: 'Coffee break' | 'Lunch break';
};
const START: State = {
  view: 'compact',
  run: 'idle',
  job: 0,
  secs: 0,
  left: 600,
  rest: 'Coffee break',
};

const two = (n: number) => String(n).padStart(2, '0');
const clock = (s: number) =>
  `${two((s / 3600) | 0)}:${two(((s % 3600) / 60) | 0)}:${two(s % 60)}`;
const mmss = (s: number) => `${two((s / 60) | 0)}:${two(s % 60)}`;
const btn = (act: string, label: string, cls = 'cap', name = '') =>
  `<button type="button" class="${cls}" data-act="${act}"${name && ` aria-label="${name}"`}>${label}</button>`;
const slots = () =>
  `<div class="slots" aria-hidden="true">${[...SLOTS].map(c => `<i data-k="${c}"></i>`).join('')}</div>`;

function view(s: State) {
  const job = JOBS[s.job]!.name;
  const led = `<i class="led"></i>`;
  const time = `<span class="clock" data-clock>${s.run === 'break' ? mmss(s.left) : clock(s.secs)}</span>`;
  if (s.view === 'quiet')
    return btn('wake', led + time, 'quiet', 'Leave quiet mode');
  if (s.view === 'compact') {
    const main =
      s.run === 'idle'
        ? btn('start', 'Start timer', 'cap accent')
        : btn('toggle', s.run === 'running' ? 'Pause' : 'Resume');
    const label =
      s.run === 'idle' ? 'Ready to track' : s.run === 'break' ? s.rest : job;
    return `<div class="irow">${btn('open', `${led}<span class="name">${label}</span>`, 'grow', 'Expand island')}${time}${main}</div>`;
  }
  if (s.view === 'jobs')
    return `<div class="irow ihead"><span class="dim grow">Switch job</span><span class="count">${JOBS.length}</span>${btn('open', 'Esc', 'ghostbtn')}</div><hr>
      <ul>${JOBS.map(
        (j, i) =>
          `<li>${btn(`job:${i}`, `<i class="led"></i><b>${two(i + 1)}</b><span class="grow">${j.name}</span><span class="ticks" aria-hidden="true">${'<i></i>'.repeat(10)}</span><em>${j.hours}</em>`, `job f${j.fill}${i === s.job ? ' current' : ''}`)}</li>`,
      ).join('')}</ul>`;
  if (s.run === 'break')
    return `<div class="irow ihead">${led}<span class="name grow">${s.rest}</span><span class="dim">${job}</span>${btn('close', '&#8963;', 'ghostbtn', 'Collapse island')}</div>
      <div class="irow">${time}<span class="grow"></span>${btn('more', '+5m')}${btn('toggle', 'Resume', 'cap accent')}</div>${slots()}`;
  const on = s.run === 'running';
  return `<div class="irow ihead">${led}<span class="name grow">${job}</span><span class="week">${JOBS[s.job]!.hours.slice(0, -1)} / 30h</span>${btn('close', '&#8963;', 'ghostbtn', 'Collapse island')}</div>
    <div class="irow">${time}<span class="grow"></span>${btn('toggle', on ? '&#10074;&#10074;' : '&#9654;', 'round play', on ? 'Pause' : 'Start')}${btn('stop', '&#9632;', 'round', 'Stop')}</div>
    ${slots()}<div class="axis" aria-hidden="true"><span>8a</span><span>12p</span><span>4p</span><span>8p</span></div><hr>
    <div class="irow chips">${on ? btn('rest', 'Rest 10m') + btn('lunch', 'Lunch 30m') : ''}<span class="grow"></span>${on ? btn('quiet', 'Quiet') : ''}${btn('jobs', 'Jobs <kbd>^J</kbd>')}</div>`;
}

export default function tallyo(root: HTMLElement) {
  const island = root.querySelector<HTMLElement>('.island')!;
  const status = root.querySelector<HTMLElement>('[role="status"]')!;
  let s: State = { ...START };
  let tick = 0;
  let visible = false;

  function paint(morph = true, focus?: string) {
    const from = island.getBoundingClientRect();
    island.getAnimations().forEach(a => a.cancel());
    island.dataset.view = s.view;
    island.dataset.run = s.run;
    island.innerHTML = `<div class="face">${view(s)}</div>`;
    if (focus)
      (
        island.querySelector<HTMLElement>(`[data-act="${focus}"]`) ??
        island.querySelector('button')
      )?.focus({ preventScroll: true });
    if (morph && calm.matches) {
      const to = island.getBoundingClientRect();
      island.animate(
        [
          { width: `${from.width}px`, height: `${from.height}px` },
          { width: `${to.width}px`, height: `${to.height}px` },
        ],
        { duration: DUR.surface, easing: EASE.drawer },
      );
      island.firstElementChild!.animate(
        [
          { opacity: 0, filter: 'blur(3px)' },
          { opacity: 1, filter: 'blur(0)' },
        ],
        { duration: DUR.state, easing: EASE.out },
      );
    }
    timers();
  }

  function timers() {
    const want = visible && (s.run === 'running' || s.run === 'break');
    if (want === !!tick) return;
    clearInterval(tick);
    tick = want
      ? window.setInterval(() => {
          if (s.run === 'running') s.secs++;
          else s.left = Math.max(s.left - 1, 0);
          const el = island.querySelector('[data-clock]');
          if (el)
            el.textContent = s.run === 'break' ? mmss(s.left) : clock(s.secs);
        }, 1000)
      : 0;
  }

  function act(a: string) {
    if (a === 'start') s = { ...s, run: 'running', view: 'open' };
    else if (a === 'open') s.view = 'open';
    else if (a === 'close') s.view = 'compact';
    else if (a === 'toggle') s.run = s.run === 'running' ? 'paused' : 'running';
    else if (a === 'stop') s = { ...START };
    else if (a === 'rest')
      s = { ...s, run: 'break', rest: 'Coffee break', left: 600 };
    else if (a === 'lunch')
      s = { ...s, run: 'break', rest: 'Lunch break', left: 1800 };
    else if (a === 'more') s.left += 300;
    else if (a === 'quiet') s.view = 'quiet';
    else if (a === 'wake') s.view = 'open';
    else if (a === 'jobs') s.view = 'jobs';
    else if (a.startsWith('job:')) s = { ...s, job: +a.slice(4), view: 'open' };
  }

  island.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!b) return;
    const a = b.dataset.act!;
    act(a);
    paint(true, e.isTrusted ? a : undefined);
    // Announce only what the visitor did; the autoplaying ghost stays silent.
    if (e.isTrusted)
      status.textContent =
        s.run === 'break' ? s.rest : `${JOBS[s.job]!.name}, ${s.run}`;
  });
  root.addEventListener('keydown', e => {
    const k =
      e.key === 'Escape' && s.view === 'jobs'
        ? 'open'
        : e.ctrlKey && e.key === 'j'
          ? 'jobs'
          : '';
    if (!k) return;
    e.preventDefault();
    act(k);
    paint(false, k === 'jobs' ? `job:${s.job}` : 'jobs');
  });

  whileVisible(root, on => ((visible = on), timers()), 0.2);
  paint(false);

  ghost(
    root,
    root.parentElement!.querySelector<HTMLButtonElement>('[data-toggle]')!,
    () => ((s = { ...START }), paint(false)),
    async g => {
      await g.click('[data-act="start"]', 2200);
      await g.click('[data-act="rest"]', 1800);
      await g.click('[data-act="more"]', 1200);
      await g.click('[data-act="toggle"]', 1500);
      await g.click('[data-act="jobs"]', 900);
      await g.click('[data-act="job:1"]', 1800);
      await g.click('[data-act="toggle"]', 1200);
      await g.click('[data-act="close"]', 1200);
    },
  );
}
