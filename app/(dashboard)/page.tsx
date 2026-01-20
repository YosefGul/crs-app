"use client";

import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { database } from "@/lib/firebase";
import type { Customer, Invoice, Payment, Quote, Appointment } from "@/lib/types";
import { StatCard } from "@/components/dashboard/stat-card";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { MonthlyRevenueChart } from "@/components/dashboard/monthly-revenue-chart";
import { RecentCustomers } from "@/components/dashboard/recent-customers";
import { UpcomingAppointments } from "@/components/dashboard/upcoming-appointments";
import { OverduePayments } from "@/components/dashboard/overdue-payments";
import { Users, TrendingUp, Clock, FileText } from "lucide-react";
import { format } from "date-fns";

export default function DashboardPage() {
  const [loadedCount, setLoadedCount] = useState(0);
  const totalListeners = 5;
  const loading = loadedCount < totalListeners;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    const refs = {
      customers: ref(database, "Customers"),
      payments: ref(database, "Payments"),
      invoices: ref(database, "Invoices"),
      quotes: ref(database, "Quotes"),
      appointments: ref(database, "Appointments"),
    };

    const unsubscribers = [
      onValue(refs.customers, (snapshot) => {
        const data = snapshot.val();
        setCustomers(data ? Object.entries(data).map(([id, value]) => ({ id, ...(value as any) })) : []);
        setLoadedCount(prev => prev + 1);
      }),
      onValue(refs.payments, (snapshot) => {
        const data = snapshot.val();
        setPayments(data ? Object.entries(data).map(([id, value]) => ({ id, ...(value as any) })) : []);
        setLoadedCount(prev => prev + 1);
      }),
      onValue(refs.invoices, (snapshot) => {
        const data = snapshot.val();
        setInvoices(data ? Object.entries(data).map(([id, value]) => ({ id, ...(value as any) })) : []);
        setLoadedCount(prev => prev + 1);
      }),
      onValue(refs.quotes, (snapshot) => {
        const data = snapshot.val();
        setQuotes(data ? Object.entries(data).map(([id, value]) => ({ id, ...(value as any) })) : []);
        setLoadedCount(prev => prev + 1);
      }),
      onValue(refs.appointments, (snapshot) => {
        const data = snapshot.val();
        setAppointments(data ? Object.entries(data).map(([id, value]) => ({ id, ...(value as any) })) : []);
        setLoadedCount(prev => prev + 1);
      }),
    ];

    return () => unsubscribers.forEach((unsub) => unsub());
  }, []);

  // Calculate stats
  const now = new Date();
  const todayStr = format(now, "yyyy-MM-dd");
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  // Filter by TL for dashboard cards
  const tlPayments = payments.filter((p) => p.currency === "TL");
  const tlInvoices = invoices.filter((i) => i.currency === "TL");

  const thisMonthRevenue = tlPayments
    .filter((p) => p.date >= startOfMonth)
    .reduce((sum, p) => sum + p.amount, 0);

  const totalUnpaid = tlInvoices
    .filter((i) => i.paymentStatus !== "paid")
    .reduce((sum, i) => sum + (i.total - i.paidAmount), 0);

  const activeQuotes = quotes.filter((q) => q.status === "sent");

  const overdueInvoices = invoices.filter(
    (i) => i.paymentStatus !== "paid" && i.dueDate < now.getTime()
  );

  const upcomingAppointmentsList = appointments
    .filter((a) => a.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const recentCustomersList = [...customers]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  // Chart data
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    return {
      date: date.toLocaleDateString("tr-TR", { weekday: "short" }),
      timestamp: new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(),
    };
  });

  const salesData = last7Days.map(({ date, timestamp }) => {
    const dayEnd = timestamp + 24 * 60 * 60 * 1000;
    const dayPayments = tlPayments.filter((p) => p.date >= timestamp && p.date < dayEnd);
    return {
      date,
      amount: dayPayments.reduce((sum, p) => sum + p.amount, 0),
    };
  });

  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - i));
    return {
      month: date.toLocaleDateString("tr-TR", { month: "short" }),
      start: new Date(date.getFullYear(), date.getMonth(), 1).getTime(),
      end: new Date(date.getFullYear(), date.getMonth() + 1, 0).getTime(),
    };
  });

  const monthlyData = last6Months.map(({ month, start, end }) => {
    const monthPayments = tlPayments.filter((p) => p.date >= start && p.date <= end);
    return {
      month,
      amount: monthPayments.reduce((sum, p) => sum + p.amount, 0),
    };
  });

  const formatCurrency = (amount: number, currency: string = "TL") => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || "₺"}${amount.toLocaleString("tr-TR")}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground">İş süreçlerinizin genel görünümü</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Toplam Müşteri"
          value={customers.length}
          icon={Users}
          loading={loading}
        />
        <StatCard
          title="Bu Ayki Gelir (TL)"
          value={formatCurrency(thisMonthRevenue)}
          icon={TrendingUp}
          loading={loading}
        />
        <StatCard
          title="Bekleyen Ödemeler (TL)"
          value={formatCurrency(totalUnpaid)}
          icon={Clock}
          loading={loading}
        />
        <StatCard
          title="Aktif Teklifler"
          value={activeQuotes.length}
          icon={FileText}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SalesChart data={salesData} loading={loading} />
        <MonthlyRevenueChart data={monthlyData} loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <RecentCustomers customers={recentCustomersList} loading={loading} />
        <UpcomingAppointments appointments={upcomingAppointmentsList} loading={loading} />
        <OverduePayments invoices={overdueInvoices} loading={loading} />
      </div>
    </div>
  );
}