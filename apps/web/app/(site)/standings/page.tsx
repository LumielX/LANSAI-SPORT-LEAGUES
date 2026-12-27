import { parseSelection } from '@yorsor/core';
import { Suspense } from 'react';
import { LiveDivision } from '@/components/LiveDivision';
import { PageSkeleton } from '@/components/PageSkeleton';
import { getPublicDivision, getVersions } from '@/lib/data';

export const metadata = { title: 'อันดับ' };

async function Content({ searchParams }: { searchParams: PageProps<'/standings'>['searchParams'] }) {
  const sp = await searchParams;
  const sel = parseSelection(String(sp.sport ?? ''), String(sp.div ?? ''));
  const data = await getPublicDivision(await getVersions(), sel.divisionId);
  return <LiveDivision key={sel.divisionId} initial={data} mode="standings" />;
}

export default function Page({ searchParams }: PageProps<'/standings'>) {
  return (
    <Suspense fallback={<PageSkeleton active="standings" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
