'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';

function fmtClock(d: Date) {
  return {
    date: d.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
    time: d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

export function Topbar() {
  const [now, setNow] = useState<{ date: string; time: string } | null>(null);
  useEffect(() => {
    setNow(fmtClock(new Date()));
    const id = setInterval(() => setNow(fmtClock(new Date())), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* Bandeau utilisateur sombre */}
      <div className="ticker px-6 py-2 flex items-center gap-3">
        <span className="pulse-live" aria-hidden />
        <span><strong>SESSION</strong> active</span>
        <span className="sep">·</span>
        <span>Poste <strong>OCP-MN-CTR-04</strong></span>
        <span className="sep">·</span>
        <span>Réseau PORT/MAN-VLAN12</span>
        <span className="sep hidden md:inline">·</span>
        <span className="hidden md:inline">Version <strong>1.0.0</strong></span>
        <span className="ml-auto tabular hidden sm:flex items-center gap-2">
          <span className="capitalize">{now?.date ?? '—'}</span>
          <span className="sep">·</span>
          <span className="tabular">{now?.time ?? '—'}</span>
        </span>
      </div>

      {/* Bandeau principal blanc avec logo + titre */}
      <header className="bg-white border-b hairline">
        <div className="px-6 py-3 flex items-center gap-5">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/ocp-logo.png" alt="OCP" width={40} height={40} priority />
            <div className="hidden sm:block leading-tight">
              <div className="eyebrow eyebrow-ocp" style={{ fontSize: 10 }}>OCP — PORT DE CASABLANCA</div>
              <div className="font-bold text-[22px] leading-none mt-0.5" style={{ letterSpacing: '-0.01em' }}>
                TRACE<span className="text-ocp-700">·</span>PORT
              </div>
            </div>
          </Link>
          <div className="ml-auto flex items-center gap-4">
            <div className="hidden lg:flex flex-col items-end leading-tight">
              <div className="eyebrow" style={{ fontSize: 10 }}>SERVICE MANUTENTION / DIVISION EXPLOITATION</div>
              <div className="text-[12px] text-bone-600 mt-0.5">F-QE-721-01-02 · Rapport journalier d'activité</div>
            </div>
            <div className="hairline-strong border-l h-9" />
            <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-2 hairline border rounded-sm">
              <div className="w-7 h-7 rounded-full bg-ocp-700 text-white grid place-items-center font-bold text-[11px]">SA</div>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold">S. ALAOUI</div>
                <div className="eyebrow" style={{ fontSize: 9 }}>CHEF D'ÉQUIPE</div>
              </div>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
