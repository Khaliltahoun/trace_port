import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { periodeFromMois } from '@/lib/period';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mois = url.searchParams.get('mois');
  if (!mois) return new Response('Paramètre mois requis', { status: 400 });
  const { debut, fin } = periodeFromMois(mois);

  const rows = db().prepare(`
    SELECT a.id, a.date_arret, a.heure_debut, a.heure_fin, a.duree_min,
           c.code AS circuit, e.code AS equipement,
           n.libelle AS nature, n.famille AS famille,
           q.code AS qualite, a.affectation, a.destination, a.description,
           u.matricule AS matricule, u.nom AS utilisateur, a.poste, a.statut
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    LEFT JOIN circuit c ON c.id = a.circuit_id
    LEFT JOIN equipement e ON e.id = a.equipement_id
    LEFT JOIN qualite q ON q.id = a.qualite_id
    LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
    WHERE a.date_arret BETWEEN ? AND ? AND a.statut <> 'ANNULE'
    ORDER BY a.heure_debut
  `).all(debut, fin) as any[];

  const headers = [
    'id', 'date', 'heure_debut', 'heure_fin', 'duree_min',
    'circuit', 'equipement', 'nature', 'famille',
    'qualite', 'affectation', 'destination', 'description',
    'matricule', 'utilisateur', 'poste', 'statut',
  ];
  const escape = (v: any) => {
    if (v == null) return '';
    const s = String(v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape((r as any)[h] ?? (r as any)[h.replace('date', 'date_arret')])).join(',')),
  ].join('\n');

  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="trace-port-arrets-${mois}.csv"`,
    },
  });
}
