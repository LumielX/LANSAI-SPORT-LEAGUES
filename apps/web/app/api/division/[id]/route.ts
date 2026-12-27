import { DIVISIONS, type DivisionId } from '@yorsor/core';
import { getPublicDivision, getVersions, getVersionsNow } from '@/lib/data';
import { resolveVersion } from '@/lib/versioning';

export async function GET(req: Request, ctx: RouteContext<'/api/division/[id]'>) {
  const { id } = await ctx.params;
  if (!DIVISIONS.some((d) => d.id === id)) return Response.json({ error: 'not found' }, { status: 404 });
  const division = id as DivisionId;
  let v = await getVersions();
  // A new version can also mean that visibility changed. Refresh both together.
  const wanted = new URL(req.url).searchParams.get('v');
  const { versioned } = await resolveVersion(wanted, v.versions[division] ?? 0, async () => {
    v = await getVersionsNow();
    return v.versions[division] ?? 0;
  });
  const data = await getPublicDivision(v, division);
  // Visibility is global, so even a versioned URL must age out quickly.
  return Response.json(data, { headers: { 'Cache-Control': wanted && !versioned ? 'no-store' : 'public, s-maxage=5' } });
}
