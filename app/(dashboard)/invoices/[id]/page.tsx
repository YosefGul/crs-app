"use client";

import { useState, useEffect, use } from "react";
import { ref, onValue, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Invoice, Payment, Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Pencil, Download, Receipt, Plus } from "lucide-react";
import Link from "next/link";
import { PaymentModal } from "@/components/payments/payment-modal";
import { exportToPDF } from "@/lib/export-utils";

const statusConfig: Record<string, { label: string; color: string }> = {
  unpaid: { label: "Ödenmedi", color: "bg-red-500/20 text-red-400" },
  partial: { label: "Kısmi Ödendi", color: "bg-orange-500/20 text-orange-400" },
  paid: { label: "Ödendi", color: "bg-green-500/20 text-green-400" },
};

const methodLabels: Record<string, string> = {
  cash: "Nakit",
  bank_transfer: "Banka Transferi",
  credit_card: "Kredi Kartı",
  check: "Çek",
};

export default function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    const invoiceRef = ref(db, `Invoices/${id}`);
    const paymentsRef = ref(db, "Payments");
    const settingsRef = ref(db, "Settings");

    const unsubInvoice = onValue(invoiceRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setInvoice({ id, ...data });
      }
      setLoading(false);
    });

    const unsubPayments = onValue(paymentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([pid, value]) => ({ id: pid, ...(value as Omit<Payment, "id">) }))
          .filter((p) => p.invoiceId === id)
          .sort((a, b) => b.date - a.date);
        setPayments(list);
      } else {
        setPayments([]);
      }
    });

    get(settingsRef).then((snapshot) => {
      if (snapshot.exists()) {
        setSettings(snapshot.val());
      }
    });

    return () => { unsubInvoice(); unsubPayments(); };
  }, [id]);

  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("tr-TR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handlePrint = () => {
    if (!invoice) return;

    const headers = ["Hizmet/Ürün", "Miktar", "Birim Fiyat", "Toplam"];
    const data = invoice.items.map(item => [
       item.name,
       item.quantity,
       formatCurrency(item.unitPrice, invoice.currency),
       formatCurrency(item.total, invoice.currency)
    ]);
    
    // Add totals to data
    data.push(["", "", "Ara Toplam", formatCurrency(invoice.subtotal, invoice.currency)]);
    data.push(["", "", `KDV (%${invoice.taxRate})`, formatCurrency(invoice.taxAmount, invoice.currency)]);
    data.push(["", "", "GENEL TOPLAM", formatCurrency(invoice.total, invoice.currency)]);

    exportToPDF(
       `FATURA - ${invoice.invoiceNumber}`,
       headers,
       data,
       `fatura_${invoice.invoiceNumber}`,
       settings?.company?.name || "ConsultCRM"
    );
 };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Fatura bulunamadı
      </div>
    );
  }

  const remaining = invoice.total - (invoice.paidAmount || 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/invoices">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">{invoice.invoiceNumber}</h1>
              <Badge className={statusConfig[invoice.paymentStatus]?.color}>
                {statusConfig[invoice.paymentStatus]?.label}
              </Badge>
            </div>
            <p className="text-muted-foreground">{invoice.customerName}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handlePrint}>
            <Download className="mr-2 h-4 w-4" />
            PDF İndir
          </Button>
          <Button asChild>
            <Link href={`/invoices/${id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" />
              Düzenle
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Fatura Detayları
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Müşteri</p>
                <p className="font-medium">{invoice.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fatura Tarihi</p>
                <p className="font-medium">{formatDate(invoice.issueDate)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Vade Tarihi</p>
                <p className="font-medium">{formatDate(invoice.dueDate)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Para Birimi</p>
                <p className="font-medium">{invoice.currency}</p>
              </div>
            </div>

            <div>
              <p className="text-sm text-muted-foreground mb-3">Kalemler</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Açıklama</TableHead>
                    <TableHead className="text-right">Miktar</TableHead>
                    <TableHead className="text-right">Birim Fiyat</TableHead>
                    <TableHead className="text-right">Toplam</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items?.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.unitPrice, invoice.currency)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(item.total, invoice.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Alt Toplam</span>
                  <span>{formatCurrency(invoice.subtotal, invoice.currency)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">KDV (%{invoice.taxRate})</span>
                  <span>{formatCurrency(invoice.taxAmount, invoice.currency)}</span>
                </div>
                <div className="flex justify-between py-2 text-lg font-bold">
                  <span>Genel Toplam</span>
                  <span className="text-primary">{formatCurrency(invoice.total, invoice.currency)}</span>
                </div>
              </div>
            </div>

            {invoice.notes && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Notlar</p>
                <p className="text-foreground">{invoice.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ödeme Özeti</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Toplam Tutar</span>
                <span>{formatCurrency(invoice.total, invoice.currency)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Ödenen</span>
                <span className="text-green-400">{formatCurrency(invoice.paidAmount || 0, invoice.currency)}</span>
              </div>
              <div className="flex justify-between py-2 text-lg font-bold">
                <span>Kalan</span>
                <span className={remaining > 0 ? "text-orange-400" : "text-green-400"}>
                  {formatCurrency(remaining, invoice.currency)}
                </span>
              </div>
              {remaining > 0 && (
                <Button className="w-full" onClick={() => setPaymentModalOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Ödeme Ekle
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ödeme Geçmişi</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Henüz ödeme yapılmamış</p>
              ) : (
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div key={payment.id} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                      <div>
                        <p className="font-medium">{formatCurrency(payment.amount, payment.currency)}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(payment.date)} - {methodLabels[payment.method] || payment.method}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <PaymentModal
        open={paymentModalOpen}
        onOpenChange={setPaymentModalOpen}
        invoice={invoice}
        onSuccess={() => setPaymentModalOpen(false)}
      />
    </div>
  );
}
