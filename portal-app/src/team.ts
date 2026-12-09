/** The Entruvant team as families meet them: a photo and what each person is for. Matched by name. */
export const TEAM: Record<string, { photo: string; role: string; email: string }> = {
  'Bob Embury': { photo: '/img/team/bob.webp', role: 'Your family advisor', email: 'bob@entruvant.com' },
  'Lawrence Ho': { photo: '/img/team/lawrence.webp', role: 'Giving', email: 'lawrence@entruvant.com' },
  'Heath Stone': { photo: '/img/team/heath.webp', role: 'Your first contact at Entruvant', email: 'heath@entruvant.com' },
  'Akash Thakrar': { photo: '/img/team/akash.webp', role: 'Dates, travel, arrangements and this platform', email: 'akash@entruvant.com' },
};

export const PLATFORM_CONTACT = 'Akash Thakrar';

export const photoOf = (name: string) => TEAM[name]?.photo;
export const initials = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
