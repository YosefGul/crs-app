"use client";

import { useState, useEffect } from "react";
import { ref, onValue, push, update, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Invoice, InvoiceItem, Customer, Quote, Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Download, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { exportToPDF } from "@/lib/export-utils";

interface InvoiceFormProps {
  invoice?: Invoice | null;
  showQuoteSelect?: boolean;
}

export function InvoiceForm({ invoice, showQuoteSelect }: InvoiceFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const [formData, setFormData] = useState({
    invoiceNumber: "",
    customerId: "",
    customerName: "",
    quoteId: "",
    issueDate: new Date().toISOString().split("T")[0],
    dueDate: "",
    currency: "TL" as "TL" | "USD" | "EUR",
    taxRate: 20,
    notes: "",
  });

  const [items, setItems] = useState<InvoiceItem[]>([
    { name: "", quantity: 1, unitPrice: 0, total: 0 },
  ]);

  useEffect(() => {
    const customersRef = ref(db, "Customers");
    const quotesRef = ref(db, "Quotes");
    const settingsRef = ref(db, "Settings");

    const unsubCustomers = onValue(customersRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Customer, "id">),
        }));
        setCustomers(list);
      }
    });

    const unsubQuotes = onValue(quotesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({ id, ...(value as Omit<Quote, "id">) }))
          .filter((q) => q.status === "approved");
        setQuotes(list);
      }
    });

    get(settingsRef).then((snapshot) => {
        if(snapshot.exists()) {
            setSettings(snapshot.val());
        }
    });

    return () => { unsubCustomers(); unsubQuotes(); };
  }, []);

  useEffect(() => {
    const generateInvoiceNumber = async () => {
      const invoicesRef = ref(db, "Invoices");
      const snapshot = await get(invoicesRef);
      let maxNumber = 0;
      const currentYear = new Date().getFullYear();

      if (snapshot.exists()) {
        const invoices = Object.values(snapshot.val()) as Invoice[];
        invoices.forEach((inv) => {
          const match = inv.invoiceNumber?.match(/FTR-(\d{4})-(\d+)/);
          if (match) {
            const year = parseInt(match[1], 10);
            const num = parseInt(match[2], 10);
            if (year === currentYear && num > maxNumber) {
              maxNumber = num;
            }
          }
        });
      }

      const nextNumber = (maxNumber + 1).toString().padStart(5, "0");
      return `FTR-${currentYear}-${nextNumber}`;
    };

    if (invoice) {
      setFormData({
        invoiceNumber: invoice.invoiceNumber,
        customerId: invoice.customerId,
        customerName: invoice.customerName,
        quoteId: invoice.quoteId || "",
        issueDate: new Date(invoice.issueDate).toISOString().split("T")[0],
        dueDate: new Date(invoice.dueDate).toISOString().split("T")[0],
        currency: invoice.currency,
        taxRate: invoice.taxRate,
        notes: invoice.notes || "",
      });
      setItems(invoice.items.length > 0 ? invoice.items : [{ name: "", quantity: 1, unitPrice: 0, total: 0 }]);
    } else {
      const now = new Date();
      const dueDate = new Date(now.setDate(now.getDate() + 30));
      
      generateInvoiceNumber().then((newInvoiceNumber) => {
        setFormData((prev) => ({
          ...prev,
          invoiceNumber: newInvoiceNumber,
          dueDate: dueDate.toISOString().split("T")[0],
          taxRate: settings?.defaults?.taxRate ?? 20,
          currency: settings?.defaults?.currency ?? "TL",
        }));
      });
    }
  }, [invoice, settings]);

  const handleCustomerChange = (customerId: string) => {
    const customer = customers.find((c) => c.id === customerId);
    setFormData({ ...formData, customerId, customerName: customer?.name || "" });
  };

  const handleQuoteChange = (quoteId: string) => {
    const quote = quotes.find((q) => q.id === quoteId);
    if (quote) {
      setFormData({
        ...formData,
        quoteId,
        customerId: quote.customerId,
        customerName: quote.customerName,
        currency: quote.currency,
        taxRate: quote.taxRate,
      });
      setItems(quote.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.total,
      })));
    }
  };

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: string | number) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    if (field === "quantity" || field === "unitPrice") {
      newItems[index].total = newItems[index].quantity * newItems[index].unitPrice;
    }
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { name: "", quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const taxAmount = subtotal * (formData.taxRate / 100);
  const total = subtotal + taxAmount;

  const formatCurrency = (amount: number) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[formData.currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const handleSubmit = async () => {
    if (!formData.customerId) {
      toast({ title: "Hata", description: "Müşteri seçmelisiniz", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const data = {
        invoiceNumber: formData.invoiceNumber,
        customerId: formData.customerId,
        customerName: formData.customerName,
        quoteId: formData.quoteId || null,
        items: items.filter((item) => item.name.trim()),
        subtotal,
        taxRate: formData.taxRate,
        taxAmount,
        total,
        currency: formData.currency,
        paidAmount: invoice?.paidAmount || 0,
        paymentStatus: invoice?.paymentStatus || "unpaid",
        issueDate: new Date(formData.issueDate).getTime(),
        dueDate: new Date(formData.dueDate).getTime(),
        notes: formData.notes.trim() || null,
      };

      if (invoice) {
        await update(ref(db, `Invoices/${invoice.id}`), data);
        toast({ title: "Başarılı", description: "Fatura güncellendi" });
      } else {
        await push(ref(db, "Invoices"), { ...data, createdAt: Date.now() });
        toast({ title: "Başarılı", description: "Fatura oluşturuldu" });
      }
      router.push("/invoices");
    } catch (error) {
      toast({ title: "Hata", description: "İşlem başarısız oldu", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
     const headers = ["Hizmet/Ürün", "Miktar", "Birim Fiyat", "Toplam"];
     const data = items.map(item => [
        item.name,
        item.quantity,
        formatCurrency(item.unitPrice),
        formatCurrency(item.total)
     ]);
     
     // Add totals to data
     data.push(["", "", "Ara Toplam", formatCurrency(subtotal)]);
     data.push(["", "", `KDV (%${formData.taxRate})`, formatCurrency(taxAmount)]);
     data.push(["", "", "GENEL TOPLAM", formatCurrency(total)]);

     exportToPDF(
        `FATURA - ${formData.invoiceNumber}`,
        headers,
        data,
        `fatura_${formData.invoiceNumber}`,
        settings?.company?.name || "ConsultCRM"
     );
  };

  return (
    <div className="space-y-6">
      {showQuoteSelect && (
        <Card>
          <CardHeader>
            <CardTitle>Tekliften Aktar</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={formData.quoteId} onValueChange={handleQuoteChange}>
              <SelectTrigger>
                <SelectValue placeholder="Onaylanmış bir teklif seçin" />
              </SelectTrigger>
              <SelectContent>
                {quotes.map((quote) => (
                  <SelectItem key={quote.id} value={quote.id}>
                    {quote.quoteNumber} - {quote.customerName} - {quote.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Fatura Bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoiceNumber">Fatura No</Label>
              <Input
                id="invoiceNumber"
                value={formData.invoiceNumber}
                onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer">Müşteri *</Label>
              <Select value={formData.customerId} onValueChange={handleCustomerChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Müşteri seçin" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Para Birimi</Label>
              <Select
                value={formData.currency}
                onValueChange={(value: "TL" | "USD" | "EUR") => setFormData({ ...formData, currency: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TL">TL</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="issueDate">Fatura Tarihi</Label>
              <Input
                id="issueDate"
                type="date"
                value={formData.issueDate}
                onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">Vade Tarihi</Label>
              <Input
                id="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Kalemler</CardTitle>
          <Button variant="outline" size="sm" onClick={addItem}>
            <Plus className="mr-2 h-4 w-4" />
            Satır Ekle
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Açıklama</TableHead>
                <TableHead className="w-[100px]">Miktar</TableHead>
                <TableHead className="w-[150px]">Birim Fiyat</TableHead>
                <TableHead className="w-[150px]">Toplam</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <Input
                      value={item.name}
                      onChange={(e) => handleItemChange(index, "name", e.target.value)}
                      placeholder="Hizmet / Ürün adı"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, "quantity", parseFloat(e.target.value) || 0)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => handleItemChange(index, "unitPrice", parseFloat(e.target.value) || 0)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{formatCurrency(item.total)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(index)}
                      disabled={items.length === 1}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Notlar</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Fatura notları"
              rows={4}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Toplam</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Alt Toplam</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">KDV</span>
                <Input
                  type="number"
                  className="w-20 h-8"
                  value={formData.taxRate}
                  onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })}
                />
                <span className="text-muted-foreground">%</span>
              </div>
              <span>{formatCurrency(taxAmount)}</span>
            </div>
            <div className="flex justify-between py-2 text-lg font-bold">
              <span>Genel Toplam</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => router.push("/invoices")}>
          İptal
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handlePrint}>
            <Download className="mr-2 h-4 w-4" />
            PDF İndir
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            <Save className="mr-2 h-4 w-4" />
            {loading ? "Kaydediliyor..." : "Kaydet"}
          </Button>
        </div>
      </div>
    </div>
  );
}