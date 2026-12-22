import { projects } from './site';
import { slugifyProjectName } from '@/lib/slug';

export type Status = 'shipped' | 'in progress' | 'experiment';

export const statusOf = (raw: string): Status =>
  raw === 'completed' ? 'shipped' : 'in progress';

// Curated, in order. Facts only: each line is traceable to the project's README or ADRs.
// Art direction (colours, type, layers) lives in components/Cover.astro, one composition per project.
export const featured: Record<
  string,
  { alt: string; short: string; line: string; year: string }
> = {
  Tallyo: { short: 'Time and pay, kept on your machine',
    alt: 'Tallyo\'s floating timer island, running on Studio retainer, above the Today view of the desktop app.',
    line: 'Local-first time and pay tracker for Windows. A floating island keeps the timer in reach.',
    year: '2026',
  },
  Queezy: { short: 'Quizzes that cite the page',
    alt: 'Three Queezy phone screens: reviewer mastery, a correct answer with its page citation, and a recall card.',
    line: 'Turns a study PDF into quizzes and recall cards that cite the exact page.',
    year: '2026',
  },
  Spillway: { short: 'An LLM gateway in one Go binary',
    alt: 'A sketch of Spillway: the first provider answers 429, so the request goes to the next one.',
    line: 'Self-hosted LLM gateway in one Go binary. Spills over across providers, no telemetry.',
    year: '2026',
  },
  Wobbl: { short: 'A drawing telephone game',
    alt: 'A real Wobbl chain: "A duck who became a wizard", the drawing of it, and the next reading, "A goose casting a very serious spell".',
    line: 'Private drawing and writing telephone game. One SQLite Durable Object per room.',
    year: '2026',
  },
  Mochi: { short: 'What you can safely spend today',
    alt: 'Safe to spend: ₱5,255.50, after bills, essentials, set-aside and buffer are taken from a ₱12,520.50 balance. Sample data.',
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
