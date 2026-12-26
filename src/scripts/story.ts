// A scroll story: the page scrolls normally and `show` is told which step is being read.
// Notes marked data-from="n" appear at step n; lines marked data-off="n" go quiet at step n.
export function follow(root: HTMLElement, show: (step: number, first: boolean) => void) {
  const items = [...root.querySelectorAll('li')];
  let step = -1;
  // The reading line sits just below the middle, clear of the drawing on a phone.
  const read = () => {
    const line = innerHeight * 0.55;
    const n = Math.max(0, items.findLastIndex(li => li.getBoundingClientRect().top <= line));
    if (n === step) return;
    const first = step < 0;
    step = n;
    root.dataset.step = String(n);
    items.forEach((li, i) => li.toggleAttribute('data-now', i === n));
    root
      .querySelectorAll<SVGElement>('[data-from]')
      .forEach(el => el.toggleAttribute('data-wait', n < Number(el.dataset.from)));
    root
      .querySelectorAll<SVGElement>('[data-off]')
      .forEach(el => el.toggleAttribute('data-dead', n >= Number(el.dataset.off)));
    show(n, first);
  };
  const io = new IntersectionObserver(read, { rootMargin: '-55% 0px -45% 0px' });
  items.forEach(li => io.observe(li));
  root.toggleAttribute('data-live', true);
  read();
}
