"use client";

import { useState, useEffect, use } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { Quote } from "@/lib/types";
import { QuoteForm } from "@/components/quotes/quote-form";

export default function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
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
      <div>
        <h1 className="text-2xl font-bold text-foreground">Teklifi Düzenle</h1>
        <p className="text-muted-foreground">{quote.quoteNumber}</p>
      </div>
      <QuoteForm quote={quote} />
    </div>
  );
}
