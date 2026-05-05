import { NextRequest } from 'next/server';
import { exportWorkbook } from '@/lib/excel-export';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const annee = Number(url.searchParams.get('annee') || '2024');
  try {
    const buf = await exportWorkbook(annee);
    const fname = `Bilan et synthèses des arrêts Année ${annee}.xlsx`;
    // Convert Buffer → Uint8Array (BodyInit compatible)
    const body = new Uint8Array(buf);
    return new Response(body, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fname)}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e: any) {
    return new Response(`Export error: ${e.message}`, { status: 500 });
  }
}
