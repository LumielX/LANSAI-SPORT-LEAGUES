import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { WatchSports } from '@/components/WatchSports';
import { currentAdmin } from '@/lib/supabase/server';

// Server-side gate on every request (proxy.ts only does the optimistic redirect).
export default async function AdminLayout({ children }: LayoutProps<'/'>) {
  const { user, role, supabase } = await currentAdmin();
  if (!user) redirect('/login');
  if (!role) redirect('/no-access');
  const { data, error } = await supabase.from('divisions').select('id').order('sort');
  if (error) throw error;
  return (
    <AdminShell email={user.email ?? ''} role={role}>
      {role === 'admin' && <WatchSports initial={data.map((d) => d.id).join(',')} />}
      {children}
    </AdminShell>
  );
}
