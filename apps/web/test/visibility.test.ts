import { describe, expect, it, vi } from 'vitest';
import { getHomeView, getPublicDivision, type Versions } from '@/lib/data';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => { throw new Error('A hidden division must not be queried'); },
}));

const hidden: Versions = {
  season: { id: 'season', name: '2570' }, divisions: [],
  versions: { 'futsal-lower': 10, 'basketball-lower': 4 }, updatedAt: {},
};

describe('public sport visibility', () => {
  it('does not fetch match data when the home page has no visible sports', async () => {
    const data = await getHomeView(hidden.season, 'key', '2026-12-27', []);
    expect(data).toEqual({ key: 'key', sports: [], live: [], today: [], latest: [], dayKey: null });
  });

  it('sends no hidden standings or fixtures but keeps a version for live reopening', async () => {
    const data = await getPublicDivision(hidden, 'futsal-lower');
    expect(data).toMatchObject({ view: null, sports: [], version: 10 });
  });

  it('uses the visible sport and its own version for an old URL', async () => {
    const data = await getPublicDivision({ ...hidden, season: null, divisions: ['basketball-lower'] }, 'futsal-lower');
    expect(data).toMatchObject({ sports: ['basketball'], version: 4, view: { divisionId: 'basketball-lower' } });
  });
});
