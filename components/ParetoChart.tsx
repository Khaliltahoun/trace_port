'use client';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Cell, Tooltip } from 'recharts';
import type { ParetoLigne } from '@/lib/kpi';

export function ParetoChart({ data }: { data: ParetoLigne[] }) {
  const maxDuree = Math.max(...data.map((d) => d.dureeMin), 1);
  const formatted = data.map((d) => ({
    name: d.libelle.length > 16 ? d.libelle.slice(0, 14) + '…' : d.libelle,
    full: d.libelle,
    famille: d.famille,
    duree: d.dureeMin,
    cumul: d.cumulPct * 100,
  }));

  const colorByFamille = (f: string) => {
    switch (f) {
      case 'EXPLOITATION': return '#C2820B';
      case 'MAINTENANCE': return '#B91C1C';
      case 'NAVIRE': return '#1E5A8A';
      case 'EXTERNE': return '#4D493B';
      case 'PLANIFIE': return '#006837';
      default: return '#A8A18A';
    }
  };

  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer>
        <ComposedChart data={formatted} margin={{ top: 12, right: 24, left: 0, bottom: 56 }}>
          <XAxis
            dataKey="name"
            angle={-32}
            textAnchor="end"
            interval={0}
            tick={{ fontSize: 11, fontFamily: 'var(--font-jetbrains-mono)', fill: '#4D493B' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 10, fontFamily: 'var(--font-jetbrains-mono)', fill: '#6F6A57' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
            tickFormatter={(v) => Math.round(v / 60) + 'h'}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 100]}
            tick={{ fontSize: 10, fontFamily: 'var(--font-jetbrains-mono)', fill: '#6F6A57' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
            tickFormatter={(v) => v + '%'}
          />
          <Tooltip
            cursor={{ fill: 'rgba(0,0,0,0.04)' }}
            contentStyle={{
              background: '#fff',
              border: '1px solid rgba(11,15,12,0.20)',
              borderRadius: 0,
              fontFamily: 'var(--font-jetbrains-mono)',
              fontSize: 12,
            }}
            formatter={(value: any, key) => {
              if (key === 'duree') return [Math.round(value / 60) + 'h ' + Math.round(value % 60) + 'min', 'Durée'];
              if (key === 'cumul') return [Math.round(value) + ' %', 'Cumul'];
              return [value, key];
            }}
            labelFormatter={(_, payload) => (payload?.[0]?.payload as any)?.full ?? ''}
          />
          <Bar yAxisId="left" dataKey="duree" maxBarSize={42}>
            {formatted.map((d, i) => (
              <Cell key={i} fill={colorByFamille(d.famille)} />
            ))}
          </Bar>
          <Line
            yAxisId="right"
            dataKey="cumul"
            stroke="#0B0F0C"
            strokeWidth={1.5}
            dot={{ r: 2.5, fill: '#0B0F0C' }}
            activeDot={{ r: 4, fill: '#00A651' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
