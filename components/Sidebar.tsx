'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const groups: { label: string; items: { num: string; href: string; label: string }[] }[] = [
  {
    label: 'PILOTAGE',
    items: [
      { num: '01', href: '/', label: 'Dashboard temps réel' },
      { num: '02', href: '/rapports', label: 'Rapports' },
    ],
  },
  {
    label: 'SAISIE & SUIVI',
    items: [
      { num: '03', href: '/arrets', label: 'Journal des arrêts' },
      { num: '04', href: '/arrets/nouveau', label: 'Nouvel arrêt' },
    ],
  },
  {
    label: 'EXPLOITATION',
    items: [
      { num: '05', href: '/tonnage', label: 'Tonnage' },
      { num: '06', href: '/navires', label: 'Navires' },
      { num: '07', href: '/trains', label: 'Trains' },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { num: '08', href: '/referentiels', label: 'Référentiels' },
      { num: '09', href: '/import-export', label: 'Import / Export' },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href);

  return (
    <aside className="w-[220px] shrink-0 hairline border-r bg-white min-h-[calc(100vh-128px)] sticky top-0">
      <nav className="py-6">
        {groups.map((g) => (
          <div key={g.label} className="mb-6">
            <div className="px-6 mb-2 eyebrow">{g.label}</div>
            <ul>
              {g.items.map((it) => (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    className={clsx('nav-link', isActive(it.href) && 'active')}
                  >
                    <span className="nav-num">{it.num}</span>
                    <span>{it.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="px-6 py-5 hairline border-t mt-auto">
        <div className="eyebrow mb-1">CADENCE CIBLE</div>
        <div className="font-display text-[28px] leading-none">
          750 <span className="text-bone-400 text-base font-mono align-baseline">t/h</span>
        </div>
        <div className="text-[11px] text-bone-500 mt-1 font-mono">PROCESSUS F-QE-721-01-02</div>
      </div>
    </aside>
  );
}
