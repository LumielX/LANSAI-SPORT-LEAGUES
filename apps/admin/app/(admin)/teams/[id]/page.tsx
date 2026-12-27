import { notFound } from 'next/navigation';
import { PageHead } from '@/components/PageHead';
import { TeamForm } from '@/components/TeamForm';
import { divisionLabel, loadDivision } from '@/lib/data';

export const metadata = { title: 'แก้ไขทีม' };

export default async function EditTeam({ params, searchParams }: PageProps<'/teams/[id]'>) {
  const { id } = await params;
  const d = await loadDivision((await searchParams).div, true);
  if (!d) return <p className="p-4">กีฬานี้ไม่ได้เปิดให้จัดการ</p>;
  const div = d.divisionId;
  const team = d.teams.find((t) => t.id === id);
  if (!team || !d.season) notFound();
  const hasMatches = d.matches.some((m) => m.homeTeamId === id || m.awayTeamId === id);
  return (
    <>
      <PageHead title={`แก้ไขทีม · ${divisionLabel(div)}`} />
      <TeamForm team={team} seasonId={d.season.id} divisionId={div} groups={d.groups} hasMatches={hasMatches} />
    </>
  );
}
