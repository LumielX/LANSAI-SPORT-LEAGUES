import { PageHead } from '@/components/PageHead';
import { SettingsEditor } from '@/components/SettingsEditor';
import { SportVisibilityEditor } from '@/components/SportVisibilityEditor';
import { currentAdmin } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export const metadata = { title: 'ตั้งค่า' };

export default async function Settings() {
  const { supabase, user, role } = await currentAdmin();
  if (!user) redirect('/login');
  if (!role) redirect('/no-access');
  const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
  if (error) throw error;
  return (
    <>
      <PageHead title="ตั้งค่าการแสดงผล" />
      <SettingsEditor showPlayed={data.show_played} />
      {role === 'super_admin' && (
        typeof data.show_futsal === 'boolean' && typeof data.show_basketball === 'boolean'
          ? <SportVisibilityEditor initial={{ futsal: data.show_futsal, basketball: data.show_basketball }} />
          : <p className="p-4 text-post">ต้องอัปเดตฐานข้อมูลก่อนจึงจะตั้งค่าการแสดงกีฬาได้</p>
      )}
    </>
  );
}
