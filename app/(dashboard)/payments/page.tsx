"use client";

import { useState, useEffect } from "react";
import { ref, onValue, remove, get, update } from "firebase/database";
import { db } from "@/lib/firebase";
import { Payment, Customer, Invoice } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PaymentModal } from "@/components/payments/payment-modal";
import { Plus, Search, MoreHorizontal, Trash2, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSearchParams } from "next/navigation";
import Loading from "./loading";

const methodLabels: Record<string, string> = {
  cash: "Nakit",
  bank_transfer: "Banka Transferi",
  credit_card: "Kredi Kartı",
  check: "Çek",
};

export default function PaymentsPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [customerFilter, setCustomerFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  useEffect(() => {
    const paymentsRef = ref(db, "Payments");
    const customersRef = ref(db, "Customers");

    const unsubPayments = onValue(paymentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Payment, "id">),
        }));
        setPayments(list.sort((a, b) => b.date - a.date));
      } else {
        setPayments([]);
      }
      setLoading(false);
    });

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

    return () => { unsubPayments(); unsubCustomers(); };
  }, []);

  const filteredPayments = payments.filter((payment) => {
    const matchesSearch = payment.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      payment.customerName.toLowerCase().includes(search.toLowerCase());
    const matchesMethod = methodFilter === "all" || payment.method === methodFilter;
    const matchesCustomer = customerFilter === "all" || payment.customerId === customerFilter;
    return matchesSearch && matchesMethod && matchesCustomer;
  });

  const totalSum = filteredPayments.reduce((sum, p) => {
    if (p.currency === "TL") return sum + p.amount;
    return sum;
  }, 0);

  const handleDelete = async () => {
    if (!paymentToDelete) return;
    try {
      // Update invoice paid amount before deleting payment
      const invoiceRef = ref(db, `Invoices/${paymentToDelete.invoiceId}`);
      const invoiceSnapshot = await get(invoiceRef);
      
      if (invoiceSnapshot.exists()) {
        const invoice = invoiceSnapshot.val() as Invoice;
        const newPaidAmount = Math.max(0, (invoice.paidAmount || 0) - paymentToDelete.amount);
        
        let newStatus: Invoice["paymentStatus"] = "partial";
        if (newPaidAmount <= 0) {
          newStatus = "unpaid";
        } else if (newPaidAmount >= invoice.total) {
          newStatus = "paid";
        }

        await update(invoiceRef, {
          paidAmount: newPaidAmount,
          paymentStatus: newStatus
        });
      }

      await remove(ref(db, `Payments/${paymentToDelete.id}`));
      toast({ title: "Başarılı", description: "Ödeme silindi ve fatura güncellendi" });
    } catch (error) {
      console.error(error);
      toast({ title: "Hata", description: "Silme işlemi başarısız", variant: "destructive" });
    }
    setDeleteDialogOpen(false);
    setPaymentToDelete(null);
  };

  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const formatDate = (timestamp: number) => new Date(timestamp).toLocaleDateString("tr-TR");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Ödemeler</h1>
          <p className="text-muted-foreground">Ödeme kayıtlarını takip edin</p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Yeni Ödeme
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Ödeme ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={methodFilter} onValueChange={setMethodFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Ödeme Yöntemi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Yöntemler</SelectItem>
            <SelectItem value="cash">Nakit</SelectItem>
            <SelectItem value="bank_transfer">Banka Transferi</SelectItem>
            <SelectItem value="credit_card">Kredi Kartı</SelectItem>
            <SelectItem value="check">Çek</SelectItem>
          </SelectContent>
        </Select>
        <Select value={customerFilter} onValueChange={setCustomerFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Müşteri" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Müşteriler</SelectItem>
            {customers.map((customer) => (
              <SelectItem key={customer.id} value={customer.id}>
                {customer.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tarih</TableHead>
              <TableHead>Müşteri</TableHead>
              <TableHead>Fatura No</TableHead>
              <TableHead>Tutar</TableHead>
              <TableHead>Para Birimi</TableHead>
              <TableHead>Ödeme Yöntemi</TableHead>
              <TableHead className="w-[70px]">Aksiyonlar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">Yükleniyor...</TableCell>
              </TableRow>
            ) : filteredPayments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {search || methodFilter !== "all" || customerFilter !== "all" ? "Sonuç bulunamadı" : "Henüz ödeme kaydı yok"}
                </TableCell>
              </TableRow>
            ) : (
              filteredPayments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>{formatDate(payment.date)}</TableCell>
                  <TableCell>{payment.customerName}</TableCell>
                  <TableCell className="font-medium">{payment.invoiceNumber}</TableCell>
                  <TableCell className="text-green-400 font-medium">
                    {formatCurrency(payment.amount, payment.currency)}
                  </TableCell>
                  <TableCell>{payment.currency}</TableCell>
                  <TableCell>{methodLabels[payment.method] || payment.method}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => { setPaymentToDelete(payment); setDeleteDialogOpen(true); }}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Sil
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {filteredPayments.length > 0 && (
        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <TrendingUp className="h-5 w-5" />
              <span>Toplam (TL)</span>
            </div>
            <span className="text-2xl font-bold text-green-400">
              {formatCurrency(totalSum, "TL")}
            </span>
          </CardContent>
        </Card>
      )}

      <PaymentModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSuccess={() => {}}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ödemeyi Sil</AlertDialogTitle>
            <AlertDialogDescription>
              Bu ödeme kaydını silmek istediğinize emin misiniz? Bu işlem fatura bakiyesini güncellemeyecektir.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>İptal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// loading.tsx
// export default function Loading() {
//   return null;
// }
