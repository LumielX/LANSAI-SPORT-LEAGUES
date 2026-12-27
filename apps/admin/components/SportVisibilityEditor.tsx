'use client';

import { SPORTS, type SportKey } from '@yorsor/core';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

export function SportVisibilityEditor({ initial }: { initial: Record<SportKey, boolean> }) {
  const router = useRouter();
  const [visible, setVisible] = useState(initial);
  const [busy, setBusy] = useState<SportKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(sport: SportKey) {
    setError(null);
    setBusy(sport);
    try {
      const result = await browserClient().from('settings')
        .update({ [`show_${sport}`]: !visible[sport] }).eq('id', 1).select('show_futsal, show_basketball');
      const row = ensureChanged(result)[0]!;
      setVisible({ futsal: row.show_futsal, basketball: row.show_basketball });
      router.refresh();
    } catch (err) {
      setError(thaiError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="px-3 pt-6" aria-labelledby="sport-visibility">
      <h2 id="sport-visibility" className="px-1 font-semibold text-navy-ink">การแสดงกีฬา</h2>
      <p className="px-1 pb-3 pt-1 text-[14px] text-ink-2">เมื่อซ่อนกีฬา เฉพาะ Super Admin จะเห็นและจัดการกีฬานั้นได้ทุกระดับชั้น ข้อมูลเดิมยังอยู่ครบ</p>
      <div className="divide-y divide-line-soft rounded-card bg-white">
        {SPORTS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <p className="font-medium text-navy-ink">{label}</p>
              <p role="status" className="text-[13px] text-ink-2">{busy === key ? 'กำลังบันทึก…' : visible[key] ? 'แสดงอยู่' : 'ซ่อนอยู่'}</p>
            </div>
            <button type="button" disabled={busy !== null} onClick={() => toggle(key)}
              aria-label={`${visible[key] ? 'ซ่อน' : 'แสดง'}${label}`}
              className={`min-h-11 min-w-24 rounded-[10px] border border-navy px-4 font-medium disabled:opacity-50 ${visible[key] ? 'text-navy' : 'bg-navy text-white'}`}>
              {visible[key] ? 'ซ่อน' : 'แสดง'}
            </button>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="p-2 text-[14px] text-loss">{error}</p>}
    </section>
  );
}
