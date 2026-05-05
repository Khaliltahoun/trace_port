'use client';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import type { SerieJournaliere } from '@/lib/kpi';

export function SerieChart({ data }: { data: SerieJournaliere[] }) {
  const formatted = data.map((d) => ({
    date: d.date.slice(8, 10),
    arrets: Math.round(d.dureeArretsMin / 60), // heures
    tonnage: d.tonnage,
  }));
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer>
        <ComposedChart data={formatted} margin={{ top: 8, right: 24, left: 0, bottom: 16 }}>
          <CartesianGrid stroke="rgba(11,15,12,0.06)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fontFamily: 'var(--font-jetbrains-mono)', fill: '#6F6A57' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 10, fontFamily: 'var(--font-jetbrains-mono)', fill: '#6F6A57' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
            tickFormatter={(v) => v + 'h'}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 10, fontFamily: 'var(--font-jetbrains-mono)', fill: '#6F6A57' }}
            axisLine={{ stroke: 'rgba(11,15,12,0.2)' }}
            tickLine={false}
            tickFormatter={(v) => (v / 1000).toFixed(0) + 'k'}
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
              if (key === 'arrets') return [value + ' h', 'Arrêts'];
              if (key === 'tonnage') return [Number(value).toLocaleString('fr-FR') + ' t', 'Tonnage'];
              return [value, key];
            }}
            labelFormatter={(d) => 'Jour ' + d}
          />
          <Bar yAxisId="left" dataKey="arrets" fill="#C2820B" maxBarSize={18} />
          <Line
            yAxisId="right"
            dataKey="tonnage"
            stroke="#006837"
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
