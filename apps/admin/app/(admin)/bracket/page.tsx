import { BracketEditor } from '@/components/BracketEditor';
import { DivisionPicker } from '@/components/DivisionPicker';
import { PageHead } from '@/components/PageHead';
import { loadDivision } from '@/lib/data';

export const metadata = { title: 'สายแข่ง' };

export default async function Bracket({ searchParams }: PageProps<'/bracket'>) {
  const d = await loadDivision((await searchParams).div);
  if (!d) return <p className="p-4">ยังไม่มีกีฬาที่เปิดให้จัดการ</p>;
  const div = d.divisionId;
  if (!d.season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  return (
    <>
      <PageHead title="สายแข่งรอบแพ้คัดออก" />
      <div className="px-4 pb-3"><DivisionPicker value={div} divisions={d.divisions} /></div>
      <BracketEditor key={div} size={d.bracketSize} matches={d.matches} teams={Object.fromEntries(d.teams.map((t) => [t.id, t]))} seasonId={d.season.id} divisionId={div} />
    </>
  );
}
