'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DIVISIONS } from '@yorsor/core';
import { SiteHeader } from './SiteHeader';
import { SportSelector } from './SportSelector';
import type { PublicDivision } from '@/lib/data';
import { jitter, readLive, useLive } from '@/lib/useLive';
import { shouldApply } from '@/lib/versioning';
import { FixturesView, type FixturesTab } from './FixturesView';
import { StandingsView } from './StandingsView';

/**
 * Renders a division view and swaps in fresh data whenever its version changes.
 * Pages key this component by division, so switching division always starts from the server's data.
 */
export function LiveDivision({ initial, mode, tab = 'program' }: {
  initial: PublicDivision; mode: 'standings' | 'fixtures'; tab?: FixturesTab;
}) {
  const [view, setView] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    // a navigation (e.g. another tab) brought server data: keep whichever is newer
    setPrevInitial(initial);
    if (initial.divisionId !== view.divisionId || shouldApply(view, initial)) setView(initial);
  }

  const current = useRef(view);
  useEffect(() => { current.current = view; }, [view]);

  const refresh = useCallback(async (versions?: Record<string, number>) => {
    const id = current.current.divisionId;
    const wanted = versions?.[id];
    if (versions && (wanted === undefined || wanted <= current.current.version)) return;
    try {
      if (wanted !== undefined) await jitter();
      const url = `/api/division/${id}${wanted !== undefined ? `?v=${wanted}` : ''}`;
      const next = await readLive<PublicDivision>(url, (value) =>
        wanted !== undefined && value.divisionId === id && value.version < wanted);
      // responses can arrive out of order: only ever move forward
      if (current.current.divisionId !== id) return;
      if (next.divisionId !== id || shouldApply(current.current, next)) { current.current = next; setView(next); }
    } catch { /* offline: keep showing the last data; the next signal or poll retries */ }
  }, []);

  useLive({ divisionId: view.divisionId, onSignal: refresh });
  const data = view.view;
  const selected = DIVISIONS.find((d) => d.id === view.divisionId)!;
  const query = data ? { sport: selected.sport, div: selected.key } : undefined;
  const title = mode === 'standings' ? 'อันดับ' : 'ตารางแข่ง';
  return (
    <>
      <SiteHeader active={mode} subtitle={data?.season ? `${title} · ฤดูกาล ${data.season}` : title} query={query} />
      {data && query ? (
        <>
          <SportSelector basePath={`/${mode}`} sports={view.sports} {...query} extra={mode === 'fixtures' ? { tab } : {}} />
          {mode === 'standings' ? <StandingsView view={data} /> : <FixturesView view={data} tab={tab} query={query} />}
        </>
      ) : <p className="px-4 py-12 text-center text-ink-2">ยังไม่มีกีฬาที่เปิดให้ชมในขณะนี้</p>}
    </>
  );
}
