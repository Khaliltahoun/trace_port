'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = {
  ok?: boolean;
  arrets?: number;
  tonnages?: number;
  navires?: number;
  trains?: number;
  warnings?: string[];
  error?: string;
};

export function ImportForm({ anneeDefault }: { anneeDefault: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [annee, setAnnee] = useState(anneeDefault);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setResult(null);
    const fd = new FormData();
    fd.set('file', file);
    fd.set('mode', mode);
    fd.set('annee', annee);
    try {
      const res = await fetch('/api/import-xlsx', { method: 'POST', body: fd });
      const json = await res.json();
      setResult(json);
      if (res.ok) router.refresh();
    } catch (err: any) {
      setResult({ error: err.message || 'Erreur réseau' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3">
      <div className="field">
        <label className="field-label">Fichier Excel <span className="req">*</span></label>
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="input"
        />
        {file && (
          <div className="text-[12px] text-bone-500 mt-1">
            {file.name} — {(file.size / 1024).toFixed(0)} Ko
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="field">
          <label className="field-label">Mode</label>
          <select value={mode} onChange={(e) => setMode(e.target.value as any)} className="select">
            <option value="merge">Fusion (ajouter)</option>
            <option value="replace">Remplacement (vider l'année)</option>
          </select>
        </div>
        <div className="field">
          <label className="field-label">Année cible</label>
          <input value={annee} onChange={(e) => setAnnee(e.target.value)} className="input" />
        </div>
      </div>

      <button
        type="submit"
        disabled={!file || busy}
        className="btn justify-center w-full"
      >
        {busy ? 'Import en cours…' : '⇡ Importer le fichier'}
      </button>

      {result && (
        <div className={`mt-2 p-3 ${result.error ? 'banner-error banner' : 'banner'}`}>
          {result.error ? (
            <strong>Erreur : {result.error}</strong>
          ) : (
            <>
              <strong>Import réussi.</strong>
              <ul className="mt-2 text-[13px] list-disc pl-5">
                <li>Arrêts importés : <strong>{result.arrets}</strong></li>
                <li>Mesures de tonnage : <strong>{result.tonnages}</strong></li>
                <li>Trains : <strong>{result.trains}</strong></li>
                <li>Navires : <strong>{result.navires}</strong></li>
              </ul>
              {result.warnings && result.warnings.length > 0 && (
                <details className="mt-2 text-[12px]">
                  <summary>{result.warnings.length} avertissement(s)</summary>
                  <ul className="mt-1 pl-5 list-disc">
                    {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </details>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}
