// Academy helpers shared by the demo and the live backend, and the course player.
import type { Lesson, LessonResource, QuizQuestion } from './data/types';
/** Links only, https only, named. */
export function cleanResources(rs?: LessonResource[]): LessonResource[] {
  return (rs ?? []).map((r) => ({ name: r.name.trim(), url: r.url.trim() })).filter((r) => r.name && /^https:\/\//.test(r.url));
}

/** Questions with at least two options; nothing for lessons that are not knowledge checks. */
export function cleanQuiz(q: QuizQuestion[] | undefined, kind: Lesson['kind']): QuizQuestion[] {
  if (kind !== 'quiz') return [];
  return (q ?? []).map((x) => ({ q: x.q.trim(), options: x.options.map((o) => o.trim()).filter(Boolean) })).filter((x) => x.q && x.options.length >= 2);
}

/** An embeddable player address for YouTube, Vimeo, Loom or Cloudflare Stream; null for a plain video file or anything else. */
export function embedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\./, '');
    if (h === 'youtube.com' && u.searchParams.get('v')) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get('v')}?rel=0`;
    if (h === 'youtu.be') return `https://www.youtube-nocookie.com/embed${u.pathname}?rel=0`;
    if (h === 'vimeo.com' && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}?dnt=1`;
    if (h === 'player.vimeo.com' || h === 'iframe.videodelivery.net' || h.endsWith('cloudflarestream.com')) return url;
    if (h === 'loom.com' && u.pathname.startsWith('/share/')) return `https://www.loom.com/embed/${u.pathname.slice(7)}`;
    return null;
  } catch {
    return null;
  }
}

/** A video file the browser can play itself, so the portal can remember where you stopped. */
export const isVideoFile = (url: string) => /^https:\/\/.+\.(mp4|webm|m4v|mov)(\?.*)?$/i.test(url);

export const KIND_LABEL: Record<Lesson['kind'], string> = { video: 'Video', reading: 'Reading', assignment: 'Assignment', quiz: 'Knowledge check' };

/** Lessons grouped by section, in order; lessons without a section go under the course's name. */
export function sections(lessons: Lesson[], fallback = 'Lessons') {
  const out: { name: string; lessons: Lesson[] }[] = [];
  for (const l of [...lessons].sort((a, b) => a.order - b.order)) {
    const name = l.section?.trim() || fallback;
    const last = out[out.length - 1];
    if (last && last.name === name) last.lessons.push(l);
    else out.push({ name, lessons: [l] });
  }
  return out;
}
