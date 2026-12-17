import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '@/lib/formatCurrency';
import type { CurrencyCode } from '@/types/domain';

interface DeptPoint {
  id: string;
  name: string;
  monthlySpend: number;
  monthlyBudgetConverted: number;
}

export function DepartmentSpendChart({
  data,
  currency,
}: {
  data: DeptPoint[];
  currency: CurrencyCode;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="name"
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
              borderRadius: '14px',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(val: number, name: string) => [
              formatMoney(Number(val), currency),
              name === 'monthlySpend' ? 'Actual Run-Rate' : 'Dept Budget',
            ]}
          />
          <Bar dataKey="monthlySpend" fill="#9B8CFF" radius={[8, 8, 0, 0]} barSize={22} />
          <Bar
            dataKey="monthlyBudgetConverted"
            fill="rgba(85, 214, 190, 0.35)"
            radius={[8, 8, 0, 0]}
            barSize={22}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

