"use client";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884d8"];

interface SalesLineChartProps {
  data: { date: string; amount: number }[];
}

export function SalesLineChart({ data }: SalesLineChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
        <XAxis dataKey="date" stroke="#888" />
        <YAxis stroke="#888" />
        <Tooltip
          contentStyle={{ backgroundColor: "#1f2937", border: "none" }}
          itemStyle={{ color: "#fff" }}
        />
        <Line
          type="monotone"
          dataKey="amount"
          stroke="#3b82f6"
          strokeWidth={2}
          name="Satış"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

interface CustomerBarChartProps {
  data: { name: string; amount: number }[];
}

export function CustomerBarChart({ data }: CustomerBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
        <XAxis type="number" stroke="#888" />
        <YAxis dataKey="name" type="category" width={100} stroke="#888" />
        <Tooltip
          contentStyle={{ backgroundColor: "#1f2937", border: "none" }}
          itemStyle={{ color: "#fff" }}
        />
        <Bar dataKey="amount" fill="#10b981" radius={[0, 4, 4, 0]} name="Tutar" />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface MonthlyComparisonChartProps {
  data: { month: string; invoiced: number; paid: number }[];
}

export function MonthlyComparisonChart({ data }: MonthlyComparisonChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
        <XAxis dataKey="month" stroke="#888" />
        <YAxis stroke="#888" />
        <Tooltip
          contentStyle={{ backgroundColor: "#1f2937", border: "none" }}
          itemStyle={{ color: "#fff" }}
        />
        <Legend />
        <Bar dataKey="invoiced" fill="#3b82f6" name="Kesilen Fatura" radius={[4, 4, 0, 0]} />
        <Bar dataKey="paid" fill="#10b981" name="Tahsilat" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface CurrencyPieChartProps {
  data: { name: string; value: number }[];
}

export function CurrencyPieChart({ data }: CurrencyPieChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          outerRadius={100}
          fill="#8884d8"
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ backgroundColor: "#1f2937", border: "none" }}
          itemStyle={{ color: "#fff" }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
