"use client";

import { useState, useEffect } from "react";
import { ref, onValue, push, update, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Quote, QuoteItem, Customer, Service, Settings } from "@/lib/types";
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

interface QuoteFormProps {
  quote?: Quote | null;
}

export function QuoteForm({ quote }: QuoteFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const [formData, setFormData] = useState({
    quoteNumber: "",
    customerId: "",
    customerName: "",
    title: "",
    description: "",
    status: "draft" as Quote["status"],
    validUntil: "",
    currency: "TL" as "TL" | "USD" | "EUR",
    taxRate: 20,
    notes: "",
  });

  const [items, setItems] = useState<QuoteItem[]>([
    { serviceId: "", name: "", quantity: 1, unitPrice: 0, total: 0 },
  ]);

  useEffect(() => {
    const customersRef = ref(db, "Customers");
    const servicesRef = ref(db, "Services");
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

    const unsubServices = onValue(servicesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({ id, ...(value as Omit<Service, "id">) }))
          .filter((s) => s.isActive);
        setServices(list);
      }
    });

    get(settingsRef).then((snapshot) => {
        if(snapshot.exists()) {
            setSettings(snapshot.val());
        }
    });

    return () => { unsubCustomers(); unsubServices(); };
  }, []);

  useEffect(() => {
    const generateQuoteNumber = async () => {
      const quotesRef = ref(db, "Quotes");
      const snapshot = await get(quotesRef);
      let maxNumber = 0;
      const currentYear = new Date().getFullYear();

      if (snapshot.exists()) {
        const quotes = Object.values(snapshot.val()) as Quote[];
        quotes.forEach((q) => {
          const match = q.quoteNumber?.match(/TKL-(\d{4})-(\d+)/);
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
      return `TKL-${currentYear}-${nextNumber}`;
    };

    if (quote) {
      setFormData({
        quoteNumber: quote.quoteNumber,
        customerId: quote.customerId,
        customerName: quote.customerName,
        title: quote.title,
        description: quote.description || "",
        status: quote.status,
        validUntil: new Date(quote.validUntil).toISOString().split("T")[0],
        currency: quote.currency,
        taxRate: quote.taxRate,
        notes: quote.notes || "",
      });
      setItems(quote.items.length > 0 ? quote.items : [{ serviceId: "", name: "", quantity: 1, unitPrice: 0, total: 0 }]);
    } else {
      const now = new Date();
      const validDate = new Date(now.setMonth(now.getMonth() + 1));
      
      // Generate number first
      generateQuoteNumber().then((newQuoteNumber) => {
        setFormData((prev) => ({
          ...prev,
          quoteNumber: newQuoteNumber,
          validUntil: validDate.toISOString().split("T")[0],
          taxRate: settings?.defaults?.taxRate ?? 20,
          currency: settings?.defaults?.currency ?? "TL",
        }));
      });
    }
  }, [quote, settings]);

  const handleCustomerChange = (customerId: string) => {
    const customer = customers.find((c) => c.id === customerId);
    setFormData({ ...formData, customerId, customerName: customer?.name || "" });
  };

  const handleServiceChange = (index: number, serviceId: string) => {
    const service = services.find((s) => s.id === serviceId);
    const newItems = [...items];
    newItems[index] = {
      ...newItems[index],
      serviceId,
      name: service?.name || "",
      unitPrice: service?.defaultPrice || 0,
      total: (service?.defaultPrice || 0) * newItems[index].quantity,
    };
    setItems(newItems);
  };

  const handleItemChange = (index: number, field: keyof QuoteItem, value: string | number) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    if (field === "quantity" || field === "unitPrice") {
      newItems[index].total = newItems[index].quantity * newItems[index].unitPrice;
    }
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { serviceId: "", name: "", quantity: 1, unitPrice: 0, total: 0 }]);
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

  const handleSubmit = async (asDraft = false) => {
    if (!formData.customerId) {
      toast({ title: "Hata", description: "Müşteri seçmelisiniz", variant: "destructive" });
      return;
    }
    if (!formData.title.trim()) {
      toast({ title: "Hata", description: "Teklif başlığı zorunludur", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const data = {
        quoteNumber: formData.quoteNumber,
        customerId: formData.customerId,
        customerName: formData.customerName,
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        items: items.filter((item) => item.name.trim()),
        subtotal,
        taxRate: formData.taxRate,
        taxAmount,
        total,
        currency: formData.currency,
        status: asDraft ? "draft" : formData.status,
        validUntil: new Date(formData.validUntil).getTime(),
        notes: formData.notes.trim() || null,
        updatedAt: Date.now(),
      };

      if (quote) {
        await update(ref(db, `Quotes/${quote.id}`), data);
        toast({ title: "Başarılı", description: "Teklif güncellendi" });
      } else {
        await push(ref(db, "Quotes"), { ...data, createdAt: Date.now() });
        toast({ title: "Başarılı", description: "Teklif oluşturuldu" });
      }
      router.push("/quotes");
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
        `TEKLİF - ${formData.quoteNumber}`,
        headers,
        data,
        `teklif_${formData.quoteNumber}`,
        settings?.company?.name || "ConsultCRM"
     );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Teklif Bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quoteNumber">Teklif No</Label>
              <Input
                id="quoteNumber"
                value={formData.quoteNumber}
                onChange={(e) => setFormData({ ...formData, quoteNumber: e.target.value })}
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
              <Label htmlFor="status">Durum</Label>
              <Select
                value={formData.status}
                onValueChange={(value: Quote["status"]) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Taslak</SelectItem>
                  <SelectItem value="sent">Gönderildi</SelectItem>
                  <SelectItem value="approved">Onaylandı</SelectItem>
                  <SelectItem value="rejected">Reddedildi</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">Teklif Başlığı *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Örn: Web Sitesi Geliştirme Hizmeti"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="validUntil">Geçerlilik Tarihi</Label>
              <Input
                id="validUntil"
                type="date"
                value={formData.validUntil}
                onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Hizmetler / Kalemler</CardTitle>
          <Button variant="outline" size="sm" onClick={addItem}>
            <Plus className="mr-2 h-4 w-4" />
            Satır Ekle
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[250px]">Hizmet</TableHead>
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
                    <Select
                      value={item.serviceId || "manual"}
                      onValueChange={(value) => {
                        if (value === "manual") {
                          handleItemChange(index, "serviceId", "");
                        } else {
                          handleServiceChange(index, value);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seçin veya manuel girin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manuel Giriş</SelectItem>
                        {services.map((service) => (
                          <SelectItem key={service.id} value={service.id}>
                            {service.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      value={item.name}
                      onChange={(e) => handleItemChange(index, "name", e.target.value)}
                      placeholder="Hizmet adı"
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
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="description">Açıklama</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Teklif açıklaması"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notlar</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Ek notlar"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Toplam</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
        <Button variant="outline" onClick={() => router.push("/quotes")}>
          İptal
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handlePrint}>
            <Download className="mr-2 h-4 w-4" />
            PDF İndir
          </Button>
          <Button variant="secondary" onClick={() => handleSubmit(true)} disabled={loading}>
            Taslak Olarak Kaydet
          </Button>
          <Button onClick={() => handleSubmit(false)} disabled={loading}>
            <Save className="mr-2 h-4 w-4" />
            {loading ? "Kaydediliyor..." : "Kaydet"}
          </Button>
        </div>
      </div>
    </div>
  );
}