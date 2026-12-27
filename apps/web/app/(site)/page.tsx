import { bangkokDateKey } from '@yorsor/core';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { LiveHome } from '@/components/LiveHome';
import { getHomeView, getVersions, versionKeyOf } from '@/lib/data';

async function Lists() {
  await connection(); // "today" depends on the request time
  const todayKey = bangkokDateKey(new Date().toISOString());
  const versions = await getVersions();
  const data = await getHomeView(versions.season, versionKeyOf(versions), todayKey, versions.divisions);
  return <LiveHome initial={data} todayKey={todayKey} />;
}

export default function Home() {
  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/school-logo-160.webp" alt="" width={30} height={30} className="size-[30px]" />
          <b className="min-w-0 text-balance text-[15px] font-bold leading-tight sm:text-[17px]">LANSAI <span className="whitespace-nowrap">SPORT LEAGUES</span></b>
          <nav className="ml-auto flex shrink-0 text-[14px] text-[#c3d1ea]" aria-label="เมนูหลัก">
            <Link href="/standings" className="rounded-md px-2 py-2 hover:text-white">อันดับ</Link>
            <Link href="/fixtures" className="rounded-md px-2 py-2 hover:text-white">ตารางแข่ง</Link>
          </nav>
        </div>
      </header>
      <main>
        <Suspense fallback={<div className="mx-auto max-w-2xl animate-pulse space-y-3 px-3 pt-6"><div className="h-32 rounded-card bg-white/70" /><div className="h-32 rounded-card bg-white/70" /></div>}>
          <Lists />
        </Suspense>
      </main>
    </>
  );
}
