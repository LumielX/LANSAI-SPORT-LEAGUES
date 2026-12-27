import { PageHead } from '@/components/PageHead';
import { TeamForm } from '@/components/TeamForm';
import { divisionLabel, loadDivision } from '@/lib/data';

export const metadata = { title: 'เพิ่มทีม' };

export default async function NewTeam({ searchParams }: PageProps<'/teams/new'>) {
  const d = await loadDivision((await searchParams).div, true);
  if (!d) return <p className="p-4">กีฬานี้ไม่ได้เปิดให้จัดการ</p>;
  const div = d.divisionId;
  if (!d.season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  return (
    <>
      <PageHead title={`เพิ่มทีม · ${divisionLabel(div)}`} />
      <TeamForm team={null} seasonId={d.season.id} divisionId={div} groups={d.groups} hasMatches={false} />
    </>
  );
}
