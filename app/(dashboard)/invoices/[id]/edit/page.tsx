"use client";

import { useState, useEffect, use } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { Invoice } from "@/lib/types";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export default function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const invoiceRef = ref(db, `Invoices/${id}`);
    const unsubscribe = onValue(invoiceRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setInvoice({ id, ...data });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [id]);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Faturayı Düzenle</h1>
        <p className="text-muted-foreground">{invoice.invoiceNumber}</p>
      </div>
      <InvoiceForm invoice={invoice} />
    </div>
  );
}
