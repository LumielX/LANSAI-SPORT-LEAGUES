import { parseSelection } from '@yorsor/core';
import { Suspense } from 'react';
import { TABS, type FixturesTab } from '@/components/FixturesView';
import { LiveDivision } from '@/components/LiveDivision';
import { PageSkeleton } from '@/components/PageSkeleton';
import { getPublicDivision, getVersions } from '@/lib/data';

export const metadata = { title: 'ตารางแข่ง' };

async function Content({ searchParams }: { searchParams: PageProps<'/fixtures'>['searchParams'] }) {
  const sp = await searchParams;
  const sel = parseSelection(String(sp.sport ?? ''), String(sp.div ?? ''));
  const tab: FixturesTab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as FixturesTab) : 'program';
  const data = await getPublicDivision(await getVersions(), sel.divisionId);
  return <LiveDivision key={sel.divisionId} initial={data} mode="fixtures" tab={tab} />;
}

export default function Page({ searchParams }: PageProps<'/fixtures'>) {
  return (
    <Suspense fallback={<PageSkeleton active="fixtures" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
