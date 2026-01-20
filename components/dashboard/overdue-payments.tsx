"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle } from "lucide-react";
import type { Invoice } from "@/lib/types";

interface OverduePaymentsProps {
  invoices: Invoice[];
  loading?: boolean;
}

export function OverduePayments({ invoices, loading }: OverduePaymentsProps) {
  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || "₺"}${amount.toLocaleString("tr-TR")}`;
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-card-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Vadesi Geçen Ödemeler
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-full h-12 rounded-lg" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-card-foreground flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-destructive" />
          Vadesi Geçen Ödemeler
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Vadesi geçen ödeme bulunmuyor
          </p>
        ) : (
          invoices.map((invoice) => (
            <div
              key={invoice.id}
              className="flex items-center justify-between p-3 rounded-lg bg-destructive/10 border border-destructive/20"
            >
              <div>
                <p className="text-sm font-medium text-card-foreground">
                  {invoice.invoiceNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  Vade: {new Date(invoice.dueDate).toLocaleDateString("tr-TR")}
                </p>
              </div>
              <span className="text-sm font-semibold text-destructive">
                {formatCurrency(invoice.total, invoice.currency)}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
