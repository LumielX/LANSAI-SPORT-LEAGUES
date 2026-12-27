'use client';

import Link from 'next/link';
import { DIVISIONS, SPORTS } from '@yorsor/core';
import { useCallback, useRef, useState } from 'react';
import type { HomeView as Data } from '@/lib/data';
import { jitter, readLive, useLive } from '@/lib/useLive';
import { homeKey, isAhead, parseHomeKey } from '@/lib/versioning';
import { HomeView } from './HomeView';

export function LiveHome({ initial, todayKey }: { initial: Data; todayKey: string }) {
  const [data, setData] = useState(initial);
  const shown = useRef(initial.key);

  const refresh = useCallback(async (versions?: Record<string, number>) => {
    let url = '/api/home';
    let wanted: string | undefined;
    if (versions) {
      const cur = parseHomeKey(shown.current);
      const merged = Object.fromEntries(DIVISIONS.map((d, i) => [d.id, Math.max(cur.versions[i] ?? 0, versions[d.id] ?? 0)]));
      wanted = homeKey(cur.seasonId === '-' ? null : cur.seasonId, merged);
      if (!isAhead(wanted, shown.current)) return;
      url += `?k=${encodeURIComponent(wanted)}`;
      await jitter();
    }
    try {
      const next = await readLive<Data>(url, (value) => !!wanted && isAhead(wanted, value.key));
      if (isAhead(next.key, shown.current)) { shown.current = next.key; setData(next); }
    } catch { /* keep last data */ }
  }, []);

  useLive({ divisionId: null, onSignal: refresh });
  const labels = SPORTS.filter((s) => data.sports.includes(s.key)).map((s) => s.label);
  return (
    <>
      <section className="relative bg-navy-deep px-5 pb-7 pt-6 text-center text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[5px] after:bg-gold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/school-logo-512.webp" alt="ตราโรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา" width={112} height={112} className="mx-auto mb-3 size-28" fetchPriority="high" />
        <h1 className="text-[36px] font-extrabold leading-[1.1]">LANSAI <span className="whitespace-nowrap"><span className="text-gold">SPORT</span> LEAGUES</span></h1>
        <p className="mt-2 text-[14px] text-[#c3d1ea]">{['การแข่งขันกีฬาภายใน', ...labels].join(' · ')}</p>
        {labels.length > 0 && <div className="mx-auto mt-5 flex max-w-sm gap-2.5">
          <Link href="/standings" className="flex h-12 flex-1 items-center justify-center rounded-[10px] bg-gold text-[15px] font-semibold text-navy-ink">ดูอันดับ</Link>
          <Link href="/fixtures" className="flex h-12 flex-1 items-center justify-center rounded-[10px] border-[1.5px] border-white/55 text-[15px] font-semibold text-white">ดูตารางแข่ง</Link>
        </div>}
      </section>
      {labels.length ? <HomeView data={data} todayKey={todayKey} />
        : <p className="px-4 py-12 text-center text-ink-2">ยังไม่มีกีฬาที่เปิดให้ชมในขณะนี้</p>}
    </>
  );
}
