"use client";

import { useState, useEffect, use } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { Quote } from "@/lib/types";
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
import { ArrowLeft, Pencil, Download, FileText } from "lucide-react";
import Link from "next/link";

const statusConfig: Record<string, { label: string; color: string }> = {
  draft: { label: "Taslak", color: "bg-gray-500/20 text-gray-400" },
  sent: { label: "Gönderildi", color: "bg-blue-500/20 text-blue-400" },
  approved: { label: "Onaylandı", color: "bg-green-500/20 text-green-400" },
  rejected: { label: "Reddedildi", color: "bg-red-500/20 text-red-400" },
};

export default function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const quoteRef = ref(db, `Quotes/${id}`);
    const unsubscribe = onValue(quoteRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setQuote({ id, ...data });
      }
      setLoading(false);
    });

    return () => unsubscribe();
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Teklif bulunamadı
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/quotes">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">{quote.quoteNumber}</h1>
              <Badge className={statusConfig[quote.status]?.color}>
                {statusConfig[quote.status]?.label}
              </Badge>
            </div>
            <p className="text-muted-foreground">{quote.title}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Download className="mr-2 h-4 w-4" />
            PDF İndir
          </Button>
          <Button asChild>
            <Link href={`/quotes/${id}/edit`}>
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
              <FileText className="h-5 w-5" />
              Teklif Detayları
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Müşteri</p>
                <p className="font-medium">{quote.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Geçerlilik Tarihi</p>
                <p className="font-medium">{formatDate(quote.validUntil)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Oluşturulma Tarihi</p>
                <p className="font-medium">{formatDate(quote.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Para Birimi</p>
                <p className="font-medium">{quote.currency}</p>
              </div>
            </div>

            {quote.description && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Açıklama</p>
                <p className="text-foreground">{quote.description}</p>
              </div>
            )}

            <div>
              <p className="text-sm text-muted-foreground mb-3">Kalemler</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hizmet</TableHead>
                    <TableHead className="text-right">Miktar</TableHead>
                    <TableHead className="text-right">Birim Fiyat</TableHead>
                    <TableHead className="text-right">Toplam</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quote.items?.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.unitPrice, quote.currency)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(item.total, quote.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {quote.notes && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Notlar</p>
                <p className="text-foreground">{quote.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Toplam</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Alt Toplam</span>
              <span>{formatCurrency(quote.subtotal, quote.currency)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">KDV (%{quote.taxRate})</span>
              <span>{formatCurrency(quote.taxAmount, quote.currency)}</span>
            </div>
            <div className="flex justify-between py-2 text-lg font-bold">
              <span>Genel Toplam</span>
              <span className="text-primary">{formatCurrency(quote.total, quote.currency)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
