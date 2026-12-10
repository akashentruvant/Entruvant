import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import type { ProfileCard, Role } from '../data/types';
import { TEAM_ROLE } from '../data/types';
import { photoOf } from '../team';

// B22: photographs, a hover card for anyone, and the small helpers the profile page shares.

export const initialsOf = (n = '') => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

/** Where a person's profile lives for the viewer. Families keep theirs under /family. */
export const profilePath = (viewer: Role, id: string, me?: string) =>
  viewer === 'family' ? (id === me ? '/family/profile' : `/family/profile/${id}`) : (id === me ? '/people' : `/people/${id}`);

// One shared cache of photograph links, so a list of fifty avatars is one request.
const cache = new Map<string, string | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
function want(ids: string[]) {
  let added = false;
  for (const id of ids) if (id && !cache.has(id) && !waiting.has(id)) { waiting.add(id); added = true; }
  if (!added || timer) return;
  timer = setTimeout(async () => {
    timer = undefined;
    const batch = [...waiting]; waiting.clear();
    try {
      const got = await api.photosFor(batch);
      for (const id of batch) cache.set(id, got[id] ?? null);
    } catch { for (const id of batch) cache.set(id, null); }
    listeners.forEach((f) => f());
  }, 30);
}
/** Forget photographs (after you change your own). */
export function refreshPhotos() { cache.clear(); listeners.forEach((f) => f()); }

export function usePhoto(id?: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    if (id) want([id]);
    return () => { listeners.delete(f); };
  }, [id]);
  if (id && !cache.has(id)) want([id]);
  return id ? cache.get(id) ?? undefined : undefined;
}

/** A round photograph, or initials where there is none. */
export function Face({ id, name, size = 32, className = '' }: { id?: string; name: string; size?: number; className?: string }) {
  // Their own photograph first; for the team, the one on entruvant.com until they add their own.
  const photo = usePhoto(id) ?? photoOf(name);
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  return photo
    ? <img className={`face ${className}`} src={photo} alt="" style={style} />
    : <span className={`face ${className}`} style={style} aria-hidden="true">{initialsOf(name)}</span>;
}

/** The time where someone is, e.g. "14:05", and whether it is a different day. */
export function localTime(tz: string, now = new Date()) {
  if (!tz) return null;
  try {
    const t = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(now);
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long' }).format(now);
    const mine = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(now);
    const city = tz.split('/').pop()!.replace(/_/g, ' ');
    return { time: t, city, day: day !== mine ? day : '' };
  } catch { return null; }
}

/** Minute by minute, for the "local time" line. */
export function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

export const roleLine = (c: Pick<ProfileCard, 'role' | 'teamRole' | 'relation' | 'org'>) =>
  c.role === 'advisor' ? `Entruvant${c.teamRole ? ` · ${TEAM_ROLE[c.teamRole]}` : ''}`
  : c.role === 'family' ? [c.relation, c.org].filter(Boolean).join(' · ')
  : c.org ?? '';

/** A name that opens a small card about the person: photograph, title, status, local time and how to reach them. */
export function PersonName({ id, name, viewer, me, children }: { id: string; name: string; viewer: Role; me: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<ProfileCard | null | 'no'>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    if (card === null) api.profileCard(id).then(setCard).catch(() => setCard('no'));
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open, card, id]);
  return (
    <span className="pn" ref={box}>
      <button type="button" className="pn-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{children ?? name}</button>
      {open && (
        <span className="pn-pop" role="dialog" aria-label={name}>
          {card === null && <span className="small muted">Loading…</span>}
          {card === 'no' && <span className="small muted">You cannot see {name}’s profile.</span>}
          {card && card !== 'no' && <MiniCard c={card} href={profilePath(viewer, id, me)} onGo={() => setOpen(false)} />}
        </span>
      )}
    </span>
  );
}

function MiniCard({ c, href, onGo }: { c: ProfileCard; href: string; onGo: () => void }) {
  const now = useMinute();
  const lt = localTime(c.timezone, now);
  return (
    <>
      <span className="pn-top">
        <Face id={c.id} name={c.name} size={52} />
        <span className="pn-who">
          <b>{c.name}</b>
          {c.title && <span>{c.title}</span>}
          <span className="small muted">{roleLine(c)}</span>
        </span>
      </span>
      {c.status && <span className="pf-status">{c.status}{c.statusUntil && <> until {new Date(c.statusUntil + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</>}</span>}
      {lt && <span className="small">{lt.time} for them{lt.day && `, ${lt.day}`} · {lt.city}</span>}
      {c.email && <a className="small" href={`mailto:${c.email}`}>{c.email}</a>}
      {c.phone && <a className="small" href={`tel:${c.phone.replace(/\s+/g, '')}`}>{c.phone}</a>}
      <Link to={href} className="pn-go" onClick={onGo}>View profile ›</Link>
    </>
  );
}

/** Shrink a photograph to a 400-pixel square JPEG in the browser. Redrawing it also drops its hidden details (camera, place). */
export async function shrinkPhoto(file: File, px = 400): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(file.type) && !file.type.startsWith('image/')) throw new Error('Choose a photograph (JPEG, PNG or WebP).');
  if (file.size > 15 * 1024 * 1024) throw new Error('That photograph is over 15 MB. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('That photograph could not be opened. Try a JPEG or PNG.')); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2, sy = Math.max(0, (img.naturalHeight - side) / 2.6); // faces sit a little above the middle
    const c = document.createElement('canvas'); c.width = px; c.height = px;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, px, px);
    g.drawImage(img, sx, sy, side, side, 0, 0, px, px);
    return c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}

/** Time zones offered first; every other zone the browser knows follows. */
export const COMMON_ZONES = ['Europe/London', 'Europe/Dublin', 'Europe/Paris', 'Europe/Zurich', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Tokyo',
  'Australia/Sydney', 'Africa/Lagos', 'Africa/Johannesburg', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto'];
export function allZones(): string[] {
  const more = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return [...COMMON_ZONES, ...more.filter((z) => !COMMON_ZONES.includes(z))];
}

export const STATUS_PRESETS = ['In meetings today', 'Travelling', 'Out of office', 'On holiday', 'Unwell', 'Working from home'];
