import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '@/lib/formatCurrency';
import type { CurrencyCode } from '@/types/domain';

interface CategorySlice {
  categoryId: string;
  name: string;
  color: string;
  monthlyAmount: number;
  sharePercent: number;
}

export function CategoryDonutChart({
  data,
  currency,
}: {
  data: CategorySlice[];
  currency: CurrencyCode;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-[var(--text-secondary)]">
        No active category spend yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="h-52 w-full sm:w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="monthlyAmount"
              nameKey="name"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.categoryId} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--glass-border-strong)',
                borderRadius: '14px',
                color: 'var(--text-primary)',
                fontSize: '12px',
              }}
              formatter={(value: number) => [
                `${formatMoney(Number(value), currency)}/mo`,
                'Monthly',
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="flex-1 space-y-2.5">
        {data.slice(0, 6).map((item) => (
          <div key={item.categoryId} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate text-[var(--text-primary)] font-medium">{item.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 font-numeric">
              <span className="text-[var(--text-secondary)]">{item.sharePercent}%</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatMoney(item.monthlyAmount, currency)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

