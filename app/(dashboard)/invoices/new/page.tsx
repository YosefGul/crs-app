"use client";

import { useSearchParams } from "next/navigation";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import { Suspense } from "react";
import Loading from "./loading";

export default function NewInvoicePage() {
  const searchParams = useSearchParams();
  const fromQuote = searchParams.get("fromQuote") === "true";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Yeni Fatura</h1>
        <p className="text-muted-foreground">
          {fromQuote ? "Onaylanmış bir tekliften fatura oluşturun" : "Yeni bir fatura oluşturun"}
        </p>
      </div>
      <Suspense fallback={<Loading />}>
        <InvoiceForm showQuoteSelect={fromQuote} />
      </Suspense>
    </div>
  );
}
