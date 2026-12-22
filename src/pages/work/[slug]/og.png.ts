import { ImageResponse } from '@vercel/og';
import type { APIRoute } from 'astro';
import { work } from '@/data/work';

export const prerender = true;

export function getStaticPaths() {
  return work.map((project) => ({
    params: { slug: project.slug },
    props: { project },
  }));
}

const bg = '#141210';
const fg = '#ece7df';
const accent = '#a39d92';

// Satori (the engine behind @vercel/og) consumes plain {type, props} nodes;
// it doesn't need a real React runtime, so build the tree with object
// literals instead of importing react/jsx-runtime, which isn't a declared
// dependency and can fail to resolve on a clean install.
type Node = { type: string; props: { style: Record<string, string | number>; children: Node | Node[] | string } };

function el(type: string, style: Record<string, string | number>, children: Node | Node[] | string): Node {
  return { type, props: { style, children } };
}

export const GET: APIRoute = async ({ props }) => {
  const { project } = props as Awaited<ReturnType<typeof getStaticPaths>>[number]['props'];

  const markup = el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      width: '1200px',
      height: '630px',
      padding: '80px',
      background: bg,
      color: fg,
      fontFamily: 'sans-serif',
    },
    [
      el('div', { display: 'flex', fontSize: 28, color: accent, letterSpacing: '0.04em', textTransform: 'uppercase' }, 'Janpol Hidalgo / Work'),
      el('div', { display: 'flex', fontSize: 64, fontWeight: 600, lineHeight: 1.15, letterSpacing: '-0.03em' }, project.name),
      el('div', { display: 'flex', gap: '16px', fontSize: 26, color: '#a8a89f' }, project.status),
    ],
  );

  return new ImageResponse(markup as never, { width: 1200, height: 630 });
};
