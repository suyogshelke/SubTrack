import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '@/lib/formatCurrency';
import type { CurrencyCode } from '@/types/domain';

interface TimelinePoint {
  key: string;
  label: string;
  actual: number | null;
  forecast: number | null;
  kind: 'ACTUAL' | 'FORECAST';
}

export function SpendingTrendChart({
  data,
  currency,
  height = 280,
}: {
  data: TimelinePoint[];
  currency: CurrencyCode;
  height?: number;
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="actualSpendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#9B8CFF" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#9B8CFF" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="forecastSpendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#55D6BE" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#55D6BE" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="var(--text-muted)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="var(--text-muted)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
            width={62}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--glass-border-strong)',
              borderRadius: '16px',
              color: 'var(--text-primary)',
              fontSize: '12px',
              boxShadow: 'var(--shadow-elevated)',
            }}
            formatter={(val: number, name: string) => [
              formatMoney(Number(val), currency),
              name === 'actual' ? 'Recorded Spend' : 'Projected Schedule',
            ]}
          />
          <Area
            type="monotone"
            dataKey="actual"
            stroke="#9B8CFF"
            strokeWidth={2.5}
            fill="url(#actualSpendGrad)"
            connectNulls={false}
          />
          <Area
            type="monotone"
            dataKey="forecast"
            stroke="#55D6BE"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            fill="url(#forecastSpendGrad)"
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

