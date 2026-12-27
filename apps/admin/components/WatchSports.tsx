'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { browserClient } from '@/lib/supabase/browser';

/** Also update tabs already open in an ordinary admin's browser. */
export function WatchSports({ initial }: { initial: string }) {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    async function check() {
      if (document.hidden) return;
      const { data } = await browserClient().from('divisions').select('id').order('sort');
      if (active && data && data.map((d) => d.id).join(',') !== initial) router.refresh();
    }
    const timer = setInterval(check, 15_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [initial, router]);
  return null;
}
