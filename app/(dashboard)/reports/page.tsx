"use client";

import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { database } from "@/lib/firebase";
import { Invoice, Payment, Quote, Customer } from "@/lib/types";
import {
  SalesLineChart,
  CustomerBarChart,
  MonthlyComparisonChart,
  CurrencyPieChart,
} from "@/components/report-charts";
import { exportToCSV, exportToPDF } from "@/lib/export-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText } from "lucide-react";
import { format, subDays, startOfYear, endOfYear, getMonth } from "date-fns";
import { tr } from "date-fns/locale";

export default function ReportsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  
  // Filters
  const [dateRange, setDateRange] = useState({
    start: subDays(new Date(), 30).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  });
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedCurrency, setSelectedCurrency] = useState<"TL" | "USD" | "EUR">("TL");

  useEffect(() => {
    const refs = [
      ref(database, "Invoices"),
      ref(database, "Payments"),
      ref(database, "Customers"),
      ref(database, "Quotes"),
    ];

    const unsubs = refs.map((r, i) =>
      onValue(r, (snapshot) => {
        const data = snapshot.exists() ? Object.values(snapshot.val()) : [];
        if (i === 0) setInvoices(data as Invoice[]);
        if (i === 1) setPayments(data as Payment[]);
        if (i === 2) setCustomers(data as Customer[]);
        if (i === 3) setQuotes(data as Quote[]);
      })
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  // --- Helpers ---
  const formatCurrency = (val: number) => {
    const symbols = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[selectedCurrency]}${val.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const filterByDate = (items: any[], dateField: string) => {
    const start = new Date(dateRange.start).getTime();
    const end = new Date(dateRange.end).getTime() + 86400000; // include end date
    return items.filter((i) => i[dateField] >= start && i[dateField] < end);
  };

  const filterByCurrency = (items: any[]) => {
    return items.filter((i) => i.currency === selectedCurrency);
  };

  // --- Tab 1 Data: Sales Report ---
  const filteredPayments = filterByCurrency(filterByDate(payments, "date"));
  const filteredInvoices = filterByCurrency(filterByDate(invoices, "issueDate"));
  const filteredQuotes = filterByCurrency(filterByDate(quotes, "createdAt"));

  const totalSales = filteredPayments.reduce((acc, p) => acc + p.amount, 0);
  const totalInvoiced = filteredInvoices.reduce((acc, i) => acc + i.total, 0);
  const pendingAmount = totalInvoiced - totalSales;
  const quoteCount = filteredQuotes.length;

  const dailySalesData = Object.values(filteredPayments.reduce((acc: Record<string, any>, p) => {
    const isoDate = format(p.date, "yyyy-MM-dd");
    if (!acc[isoDate]) {
      acc[isoDate] = { 
        date: format(p.date, "dd MMM", { locale: tr }), 
        amount: 0,
        timestamp: new Date(p.date).getTime() // Keep timestamp for sorting
      };
    }
    acc[isoDate].amount += p.amount;
    return acc;
  }, {})).sort((a: any, b: any) => a.timestamp - b.timestamp);

  const salesByCustomer = filteredPayments.reduce((acc: any[], p) => {
    const existing = acc.find((i) => i.name === p.customerName);
    if (existing) existing.amount += p.amount;
    else acc.push({ name: p.customerName, amount: p.amount });
    return acc;
  }, []).sort((a, b) => b.amount - a.amount).slice(0, 10);

  // --- Tab 2 Data: Customer Report ---
  const customerStats = customers.map(c => {
    const cQuotes = quotes.filter(q => q.customerId === c.id && q.currency === selectedCurrency);
    const cInvoices = invoices.filter(i => i.customerId === c.id && i.currency === selectedCurrency);
    const cPayments = payments.filter(p => p.customerId === c.id && p.currency === selectedCurrency);
    const totalInvoiced = cInvoices.reduce((sum, i) => sum + i.total, 0);
    const totalPaid = cPayments.reduce((sum, p) => sum + p.amount, 0);
    
    return {
      name: c.name,
      quoteCount: cQuotes.length,
      invoiceCount: cInvoices.length,
      totalPaid,
      outstanding: totalInvoiced - totalPaid
    };
  }).sort((a, b) => b.totalPaid - a.totalPaid);

  // --- Tab 3 Data: Monthly Comparison ---
  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const monthStart = new Date(parseInt(selectedYear), i, 1).getTime();
    const monthEnd = new Date(parseInt(selectedYear), i + 1, 0).getTime();
    
    const monthInvoices = invoices.filter(inv => 
        inv.issueDate >= monthStart && 
        inv.issueDate <= monthEnd && 
        inv.currency === selectedCurrency
    );
    const monthPayments = payments.filter(pay => 
        pay.date >= monthStart && 
        pay.date <= monthEnd && 
        pay.currency === selectedCurrency
    );

    return {
      month: format(new Date(parseInt(selectedYear), i, 1), "MMMM", { locale: tr }),
      invoiced: monthInvoices.reduce((sum, inv) => sum + inv.total, 0),
      paid: monthPayments.reduce((sum, pay) => sum + pay.amount, 0)
    };
  });

  // --- Tab 4 Data: Currency ---
  const currencyData = invoices.reduce((acc: any[], inv) => {
    const existing = acc.find(c => c.name === inv.currency);
    if (existing) existing.value += inv.total;
    else acc.push({ name: inv.currency, value: inv.total });
    return acc;
  }, []);

  // --- Exports ---
  const handleExport = (type: "csv" | "pdf", tab: string) => {
    if (tab === "sales") {
      if (type === "csv") exportToCSV(filteredPayments, "satis_raporu");
      else exportToPDF("Satış Raporu", ["Tarih", "Müşteri", "Tutar", "Para Birimi"], filteredPayments.map(p => [format(p.date, "dd.MM.yyyy"), p.customerName, p.amount, p.currency]), "satis_raporu");
    }
    if (tab === "customers") {
      if (type === "csv") exportToCSV(customerStats, "musteri_raporu");
      else exportToPDF("Müşteri Raporu", ["Müşteri", "Teklif", "Fatura", "Ödenen", "Bekleyen"], customerStats.map(c => [c.name, c.quoteCount, c.invoiceCount, c.totalPaid, c.outstanding]), "musteri_raporu");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Raporlar</h1>
        <Select value={selectedCurrency} onValueChange={(v: any) => setSelectedCurrency(v)}>
            <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Para Birimi" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="TL">Türk Lirası (₺)</SelectItem>
                <SelectItem value="USD">Amerikan Doları ($)</SelectItem>
                <SelectItem value="EUR">Euro (€)</SelectItem>
            </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="sales" className="space-y-6">
        <TabsList>
          <TabsTrigger value="sales">Satış Raporu</TabsTrigger>
          <TabsTrigger value="customers">Müşteri Raporu</TabsTrigger>
          <TabsTrigger value="monthly">Aylık Karşılaştırma</TabsTrigger>
          <TabsTrigger value="currency">Para Birimi</TabsTrigger>
        </TabsList>

        {/* --- Tab 1: Satış Raporu --- */}
        <TabsContent value="sales" className="space-y-6">
          <div className="flex justify-between items-center bg-card p-4 rounded-lg border">
            <div className="flex gap-4">
              <Input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="w-40"
              />
              <Input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="w-40"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => handleExport("csv", "sales")}>
                <FileText className="mr-2 h-4 w-4" /> Excel
              </Button>
              <Button variant="outline" onClick={() => handleExport("pdf", "sales")}>
                <Download className="mr-2 h-4 w-4" /> PDF
              </Button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Toplam Tahsilat</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalSales)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Kesilen Fatura</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalInvoiced)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Bekleyen Ödeme</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(pendingAmount)}</div>
              </CardContent>
            </Card>
             <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Verilen Teklif</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{quoteCount}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Günlük Satışlar</CardTitle>
              </CardHeader>
              <CardContent>
                <SalesLineChart data={dailySalesData} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>En Çok Kazandıran Müşteriler</CardTitle>
              </CardHeader>
              <CardContent>
                <CustomerBarChart data={salesByCustomer} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* --- Tab 2: Müşteri Raporu --- */}
        <TabsContent value="customers" className="space-y-6">
           <div className="flex justify-end gap-2 mb-4">
              <Button variant="outline" onClick={() => handleExport("csv", "customers")}>
                <FileText className="mr-2 h-4 w-4" /> Excel
              </Button>
              <Button variant="outline" onClick={() => handleExport("pdf", "customers")}>
                <Download className="mr-2 h-4 w-4" /> PDF
              </Button>
           </div>
           <Card>
            <CardContent className="p-0">
               <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Müşteri</TableHead>
                    <TableHead>Teklifler</TableHead>
                    <TableHead>Faturalar</TableHead>
                    <TableHead>Ödenen</TableHead>
                    <TableHead>Bekleyen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customerStats.map((c, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{c.quoteCount}</TableCell>
                      <TableCell>{c.invoiceCount}</TableCell>
                      <TableCell className="text-green-600">{formatCurrency(c.totalPaid)}</TableCell>
                      <TableCell className="text-red-600">{formatCurrency(c.outstanding)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
           </Card>
        </TabsContent>

        {/* --- Tab 3: Aylık Karşılaştırma --- */}
        <TabsContent value="monthly" className="space-y-6">
          <div className="w-[200px]">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger>
                <SelectValue placeholder="Yıl Seç" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="2026">2026</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Aylık Gelir Karşılaştırması ({selectedYear})</CardTitle>
            </CardHeader>
            <CardContent>
              <MonthlyComparisonChart data={monthlyData} />
            </CardContent>
          </Card>
          
           <Card>
            <CardContent className="p-0">
               <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ay</TableHead>
                    <TableHead>Kesilen</TableHead>
                    <TableHead>Tahsil Edilen</TableHead>
                    <TableHead>Tahsilat Oranı</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlyData.map((m, i) => (
                    <TableRow key={i}>
                      <TableCell>{m.month}</TableCell>
                      <TableCell>{formatCurrency(m.invoiced)}</TableCell>
                      <TableCell>{formatCurrency(m.paid)}</TableCell>
                      <TableCell>
                        {m.invoiced > 0 ? ((m.paid / m.invoiced) * 100).toFixed(1) : 0}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
           </Card>
        </TabsContent>

        {/* --- Tab 4: Para Birimi --- */}
        <TabsContent value="currency" className="space-y-6">
           <div className="grid md:grid-cols-2 gap-6">
             <Card>
               <CardHeader>
                 <CardTitle>Para Birimi Dağılımı</CardTitle>
               </CardHeader>
               <CardContent>
                 <CurrencyPieChart data={currencyData} />
               </CardContent>
             </Card>
             <Card>
              <CardHeader><CardTitle>Detaylar</CardTitle></CardHeader>
              <CardContent>
                 <Table>
                   <TableHeader>
                     <TableRow>
                       <TableHead>Para Birimi</TableHead>
                       <TableHead>Toplam Tutar</TableHead>
                     </TableRow>
                   </TableHeader>
                   <TableBody>
                      {currencyData.map((c, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-bold">{c.name}</TableCell>
                          <TableCell>{c.value.toLocaleString()} {c.name === 'TL' ? '₺' : c.name === 'USD' ? '$' : '€'}</TableCell>
                        </TableRow>
                      ))}
                   </TableBody>
                 </Table>
              </CardContent>
             </Card>
           </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}