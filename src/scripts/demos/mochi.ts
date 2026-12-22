// Mochi's purchase preview, on the article's sample day (Wednesday, Nov 25; payday Monday).
// The arithmetic mirrors computeView/previewPurchase in Mochi's engine, in centavos;
// the labels and verdict copy are the app's own.
import { ghost } from '../ghost';

const SPENDABLE = 12_520_50; // at the start of today
const BILLS = 4_015_00;
const SET_ASIDE = 1_000_00;
const BUFFER = 500_00;
const PER_DAY = 350_00;
const DAYS = 5;
const SPENT = 120_00; // already spent today
const POOL = SPENDABLE - BILLS - SET_ASIDE - BUFFER - PER_DAY * DAYS;
// The days after today, up to the day before payday.
const LATER = ['Thu, Nov 26', 'Fri, Nov 27', 'Sat, Nov 28', 'Sun, Nov 29'];

export function preview(amount: number) {
  const beyond = Math.max(0, SPENT + amount - PER_DAY);
  const safe = POOL - beyond;
  const today = PER_DAY + Math.floor(POOL / DAYS) - SPENT - amount;
  const verdict =
    safe < 0 ? 'shortfall' : today >= 0 ? 'fitsToday' : 'fitsPeriod';
  // Essentials only until then: the pool stays put while fewer days share it.
  const on =
    verdict === 'fitsPeriod'
      ? LATER.findIndex((_, i) => Math.floor(POOL / (DAYS - 1 - i)) >= amount)
      : -1;
  return { beyond, safe, today, verdict, on };
}

/** Mochi's formatAmount: "whole" rounds down and drops the centavos. */
function peso(amount: number, whole = false) {
  const value = Math.abs(whole ? Math.floor(amount / 100) * 100 : amount);
  const digits = whole ? 0 : 2;
  const text = (value / 100).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${amount < 0 ? '−' : ''}₱${text}`;
}

const inDays = (n: number) => (n === 1 ? 'tomorrow' : `in ${n} days`);

function copy(amount: number) {
  const p = preview(amount);
  if (!amount)
    return {
      ...p,
      title: 'Five days to payday',
      body: 'Type a price to check it before you pay.',
    };
  if (p.verdict === 'fitsToday')
    return {
      ...p,
      title: 'Fits today',
      body: `You would still have ${peso(p.today, true)} for the rest of today.`,
    };
  if (p.verdict === 'shortfall')
    return {
      ...p,
      title: 'This would leave you short',
      body: `You would be ${peso(-p.safe)} short before payday. Bills and essentials stay reserved first.`,
    };
  const fits =
    p.on < 0
      ? ''
      : ` It fits on ${LATER[p.on]} (${inDays(p.on + 1)}) if you spend only on essentials until then.`;
  return {
    ...p,
    title: 'Fits until payday, not today',
    body: `It is ${peso(-p.today)} over today. The days until payday share less: Safe-to-Spend becomes ${peso(p.safe, true)}.${fits}`,
  };
}

export default function mochi(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('.mc')!;
  const line = (key: string, label: string, detail: string, value: number) =>
    `<div class="mc-line" data-line="${key}"><dt>${label}<small>${detail}</small></dt><dd>${peso(value)}</dd></div>`;
  box.innerHTML = `
    <label class="mc-field">What does it cost?
      <span class="mc-input">₱<input inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0"></span>
    </label>
    <input type="range" class="mc-range" min="0" max="7000" step="50" aria-label="Price">
    <div class="mc-presets">
      ${[900, 2500, 6000].map(n => `<button type="button" data-price="${n}">${peso(n * 100, true)}</button>`).join('')}
    </div>
    <div class="mc-verdict"><strong></strong><p></p></div>
    <dl class="mc-lines">
      ${line('spendable', 'Spendable Wallets', 'at the start of today', SPENDABLE)}
      ${line('bills', 'Bills and Debt payments', 'Atome, Meralco, Globe', -BILLS)}
      ${line('aside', 'Set-aside', 'Not yet moved to savings this period', -SET_ASIDE)}
      ${line('buffer', 'Buffer', 'Kept for surprises', -BUFFER)}
      ${line('daily', 'Daily essentials', `${peso(PER_DAY, true)} × ${DAYS} days, today included`, -PER_DAY * DAYS)}
      ${line('beyond', "Spent beyond today's essentials", `${peso(SPENT, true)} already spent today`, 0)}
      <div class="mc-line mc-total"><dt>Safe-to-Spend</dt><dd></dd></div>
    </dl>`;
  const $ = <T extends Element = HTMLElement>(s: string) =>
    box.querySelector<T>(s)!;
  const field = $<HTMLInputElement>('.mc-input input');
  const range = $<HTMLInputElement>('.mc-range');
  const status = root.querySelector('.sr')!;

  function show(pesos: number) {
    const c = copy(pesos * 100);
    if (document.activeElement !== field)
      field.value = pesos ? String(pesos) : '';
    range.value = String(pesos);
    box.dataset.verdict = pesos ? c.verdict : 'idle';
    $('.mc-verdict strong').textContent = c.title;
    $('.mc-verdict p').textContent = c.body;
    $('[data-line="beyond"] dd').textContent = peso(-c.beyond);
    $('[data-line="beyond"]').toggleAttribute('data-zero', !c.beyond);
    $('.mc-total dd').textContent = peso(c.safe);
    box.querySelectorAll<HTMLElement>('[data-price]').forEach(b => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.price) === pesos));
    });
  }
  const announce = () => {
    status.textContent = `${$('.mc-verdict strong').textContent}. ${$('.mc-verdict p').textContent}`;
  };
  const reset = () => show(0);

  box.addEventListener('click', e => {
    const price = (e.target as Element).closest<HTMLElement>('[data-price]')
      ?.dataset.price;
    if (!price) return;
    show(Number(price));
    if (e.isTrusted) announce();
  });
  field.addEventListener('input', () => {
    field.value = field.value.replace(/\D/g, '');
    show(Number(field.value));
  });
  range.addEventListener('input', () => show(Number(range.value)));
  field.addEventListener('change', announce);
  range.addEventListener('change', announce);
  reset();

  ghost(
    root,
    root.parentElement!.querySelector<HTMLButtonElement>('[data-toggle]')!,
    reset,
    async g => {
      await g.wait(900);
      await g.click('[data-price="900"]', 2600);
      await g.click('[data-price="2500"]', 4800);
      await g.click('[data-price="6000"]', 3800);
    },
  );
}
