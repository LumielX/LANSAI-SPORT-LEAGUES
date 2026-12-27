'use client';

import { useEffect, useRef } from 'react';
import { LiveController, type LiveStatus, type VersionMap } from './liveController';
import { browserClient } from './supabase-browser';

/** Wires LiveController (tested separately) to Supabase Realtime and the page's visibility. */
export function useLive({ divisionId, onSignal }: { divisionId: string | null; onSignal: (versions: VersionMap | undefined) => void }) {
  const signal = useRef(onSignal);
  useEffect(() => { signal.current = onSignal; });

  useEffect(() => {
    const supabase = browserClient();
    const controller = new LiveController({
      forcePoll: new URLSearchParams(location.search).get('live') === 'poll',
      signal: (v) => signal.current(v),
      open(onVersion, onStatus) {
        // unique topic per session: realtime-js hands back a still-leaving channel when a topic is reused
        const channel = supabase
          .channel(`versions:${divisionId ?? 'all'}:${crypto.randomUUID()}`)
          .on('postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'division_versions', ...(divisionId ? { filter: `division_id=eq.${divisionId}` } : {}) },
            (payload) => {
              const row = payload.new as { division_id?: string; version?: number };
              if (row.division_id) onVersion(row.division_id, Number(row.version));
            })
          .subscribe((status) => onStatus(status as LiveStatus));
        return { close: () => { void supabase.removeChannel(channel); } };
      },
      async read() {
        let q = supabase.from('division_versions').select('division_id, version, seasons!inner(is_current)').eq('seasons.is_current', true);
        if (divisionId) q = q.eq('division_id', divisionId);
        const { data, error } = await q;
        if (error) throw error;
        return Object.fromEntries((data ?? []).map((r) => [r.division_id as string, Number(r.version)]));
      },
    });
    const onVisibility = () => controller.setVisible(document.visibilityState === 'visible');
    controller.start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { document.removeEventListener('visibilitychange', onVisibility); controller.stop(); };
  }, [divisionId]);
}

/** Spread simultaneous refetches over ~1.5 s so one save does not reach the server as one spike. */
export const jitter = () => new Promise((r) => setTimeout(r, Math.random() * 1_500));

/** A rapid hide/show can beat the short version cache. Retry once after it expires
 * because a healthy realtime channel has no periodic poll to correct stale data. */
export async function readLive<T>(url: string, behind: (value: T) => boolean): Promise<T> {
  async function read(): Promise<T> {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('โหลดข้อมูลไม่สำเร็จ');
    return res.json();
  }
  const data = await read();
  if (!behind(data)) return data;
  await new Promise((resolve) => setTimeout(resolve, 2_100));
  return read();
}
