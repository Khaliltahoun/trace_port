import { NextRequest } from 'next/server';
import { importWorkbook } from '@/lib/excel-import';
import { revalidatePath } from 'next/cache';

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get('file');
    const mode = (form.get('mode') as string) || 'merge';
    const annee = Number(form.get('annee') || '2024');

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: 'Fichier manquant' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const result = await importWorkbook(buf, { mode: mode as any, annee });

    revalidatePath('/');
    revalidatePath('/arrets');
    revalidatePath('/tonnage');
    revalidatePath('/navires');
    revalidatePath('/trains');
    revalidatePath('/import-export');

    return Response.json({ ok: true, ...result });
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message || 'Erreur import' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
}

export const runtime = 'nodejs';
export const maxDuration = 60;
