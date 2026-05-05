import type { Metadata } from 'next';
import { Sidebar } from '@/components/Sidebar';
import { Topbar } from '@/components/Topbar';
import './globals.css';

// Calibri is the primary font (most enterprise machines have it via Office).
// Fallback chain in globals.css covers Carlito (CDN), Segoe UI, Arial.

export const metadata: Metadata = {
  title: 'TRACE-PORT — Suivi des arrêts | OCP Casablanca',
  description:
    'Système d\'information de traçabilité et de pilotage des arrêts du service Manutention. Port OCP Casablanca.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="paper-bg min-h-screen">
        <Topbar />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </body>
    </html>
  );
}
