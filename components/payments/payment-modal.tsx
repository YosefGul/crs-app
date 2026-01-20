"use client";

import React from "react"

import { useState, useEffect } from "react";
import { ref, push, update, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { Invoice, Payment } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice?: Invoice | null;
  onSuccess: () => void;
}

export function PaymentModal({
  open,
  onOpenChange,
  invoice: propInvoice,
  onSuccess,
}: PaymentModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(propInvoice || null);

  const [formData, setFormData] = useState({
    invoiceId: propInvoice?.id || "",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    method: "bank_transfer" as Payment["method"],
    notes: "",
  });

  useEffect(() => {
    if (!propInvoice) {
      const invoicesRef = ref(db, "Invoices");
      const unsubscribe = onValue(invoicesRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const list = Object.entries(data)
            .map(([id, value]) => ({ id, ...(value as Omit<Invoice, "id">) }))
            .filter((inv) => inv.paymentStatus !== "paid");
          setInvoices(list);
        }
      });
      return () => unsubscribe();
    }
  }, [propInvoice]);

  useEffect(() => {
    if (propInvoice) {
      setSelectedInvoice(propInvoice);
      setFormData((prev) => ({ ...prev, invoiceId: propInvoice.id }));
    }
  }, [propInvoice, open]);

  const handleInvoiceChange = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    setSelectedInvoice(inv || null);
    setFormData({ ...formData, invoiceId });
  };

  const remaining = selectedInvoice
    ? selectedInvoice.total - (selectedInvoice.paidAmount || 0)
    : 0;

  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) {
      toast({ title: "Hata", description: "Fatura seçmelisiniz", variant: "destructive" });
      return;
    }

    const amount = parseFloat(formData.amount);
    if (!amount || amount <= 0) {
      toast({ title: "Hata", description: "Geçerli bir tutar girin", variant: "destructive" });
      return;
    }

    if (amount > remaining + 0.01) {
      toast({ title: "Hata", description: "Tutar kalan borçtan fazla olamaz", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const paymentData = {
        invoiceId: selectedInvoice.id,
        invoiceNumber: selectedInvoice.invoiceNumber,
        customerId: selectedInvoice.customerId,
        customerName: selectedInvoice.customerName,
        amount,
        currency: selectedInvoice.currency,
        method: formData.method,
        date: new Date(formData.date).getTime(),
        notes: formData.notes.trim() || null,
        createdAt: Date.now(),
      };

      await push(ref(db, "Payments"), paymentData);

      const newPaidAmount = (selectedInvoice.paidAmount || 0) + amount;
      const newStatus = newPaidAmount >= selectedInvoice.total ? "paid" : "partial";

      await update(ref(db, `Invoices/${selectedInvoice.id}`), {
        paidAmount: newPaidAmount,
        paymentStatus: newStatus,
      });

      toast({ title: "Başarılı", description: "Ödeme kaydedildi" });
      onSuccess();
      onOpenChange(false);
      setFormData({
        invoiceId: "",
        amount: "",
        date: new Date().toISOString().split("T")[0],
        method: "bank_transfer",
        notes: "",
      });
      setSelectedInvoice(null);
    } catch (error) {
      toast({ title: "Hata", description: "İşlem başarısız oldu", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Yeni Ödeme</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!propInvoice && (
            <div className="space-y-2">
              <Label htmlFor="invoice">Fatura *</Label>
              <Select value={formData.invoiceId} onValueChange={handleInvoiceChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Fatura seçin" />
                </SelectTrigger>
                <SelectContent>
                  {invoices.map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} - {inv.customerName} - Kalan: {formatCurrency(inv.total - (inv.paidAmount || 0), inv.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedInvoice && (
            <div className="p-3 rounded-lg bg-muted/50 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Toplam Tutar:</span>
                <span>{formatCurrency(selectedInvoice.total, selectedInvoice.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ödenen:</span>
                <span>{formatCurrency(selectedInvoice.paidAmount || 0, selectedInvoice.currency)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Kalan:</span>
                <span className="text-orange-400">{formatCurrency(remaining, selectedInvoice.currency)}</span>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="amount">Ödeme Tutarı *</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              max={remaining}
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              placeholder="0.00"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Ödeme Tarihi *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="method">Ödeme Yöntemi</Label>
              <Select
                value={formData.method}
                onValueChange={(value: Payment["method"]) => setFormData({ ...formData, method: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Nakit</SelectItem>
                  <SelectItem value="bank_transfer">Banka Transferi</SelectItem>
                  <SelectItem value="credit_card">Kredi Kartı</SelectItem>
                  <SelectItem value="check">Çek</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notlar</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Ödeme notları"
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              İptal
            </Button>
            <Button type="submit" disabled={loading || !selectedInvoice}>
              {loading ? "Kaydediliyor..." : "Ödemeyi Kaydet"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
