import { projects } from './site';
import { slugifyProjectName } from '@/lib/slug';

export type Status = 'shipped' | 'in progress' | 'experiment';

export const statusOf = (raw: string): Status =>
  raw === 'completed' ? 'shipped' : 'in progress';

// Curated, in order. Facts only: each line is traceable to the project's README or ADRs.
// Art direction (colours, type, layers) lives in components/Cover.astro, one composition per project.
export const featured: Record<
  string,
  { alt: string; line: string; year: string }
> = {
  Chrono: {
    alt: 'Chrono (Tallyo) Today view: tracked time, a day timeline and the session list, in the Obsidian theme.',
    line: 'Local-first time and pay tracker for Windows. Active sessions survive crashes and sleep.',
    year: '2026',
  },
  Queezy: {
    alt: 'Queezy on a phone: the library, a true or false question, and mastery.',
    line: 'Turns a study PDF into quizzes and recall cards that cite the exact page.',
    year: '2026',
  },
  Spillway: {
    alt: 'Diagram of Spillway routing a request across providers and spilling over on failure.',
    line: 'Self-hosted LLM gateway in one Go binary. Spills over across providers, no telemetry.',
    year: '2026',
  },
  Wobbl: {
    alt: 'Wobbl: the room lobby, a draw turn and the reveal.',
    line: 'Private drawing and writing telephone game. One SQLite Durable Object per room.',
    year: '2026',
  },
  Mochi: {
    alt: 'Mochi mascot waving beside a coin, a jar and a wallet on a cream background.',
    line: 'Philippines-first finance app that says what you can safely spend today.',
    year: '2026',
  },
};

export const work = projects.map(p => ({
  ...p,
  slug: slugifyProjectName(p.name),
  status: statusOf(p.status),
  cover: featured[p.name] ?? null,
}));
