"use client";

import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { rupiah } from "@/lib/format";

export type MonthPoint = { month: string; income: number; expense: number };
export type CategoryPoint = { name: string; value: number; color: string };

// CSS variables from globals.css, so the charts follow dark mode.
const tick = { fontSize: 12, fill: "var(--chart-tick)" };
const tooltip = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: 12,
    color: "var(--ink)",
    fontSize: 13,
    boxShadow: "0 12px 32px -12px rgb(0 0 0 / 0.25)",
  },
  labelStyle: { color: "var(--muted)", marginBottom: 4 },
};

// Short axis labels: 1,5 jt, 750 rb.
const compact = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : v >= 1000 ? `${Math.round(v / 1000)} rb` : String(v);

export function CashflowChart({ data }: { data: MonthPoint[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="cashflow-income" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#007a5c" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#007a5c" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="cashflow-expense" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dc2626" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#dc2626" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={tick} />
          <YAxis
            tickFormatter={compact}
            tickLine={false}
            axisLine={false}
            tick={tick}
            width={52}
          />
          <Tooltip formatter={(v) => rupiah(Number(v))} {...tooltip} cursor={{ stroke: "var(--chart-grid)" }} />
          <Area type="monotone" dataKey="income" name="Pemasukan" stroke="#007a5c" strokeWidth={2} fill="url(#cashflow-income)" />
          <Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#dc2626" strokeWidth={2} fill="url(#cashflow-expense)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDonut({ data }: { data: CategoryPoint[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="92%"
            paddingAngle={2}
            stroke="none"
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip formatter={(v) => rupiah(Number(v))} {...tooltip} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
