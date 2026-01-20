"use client";

import { useState, useEffect } from "react";
import { ref, onValue, remove, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Invoice, Customer, Payment } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Eye, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";
import Loading from "./loading";

const statusConfig: Record<string, { label: string; color: string }> = {
  unpaid: { label: "Ödenmedi", color: "bg-red-500/20 text-red-400 border-red-500/30" },
  partial: { label: "Kısmi Ödendi", color: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  paid: { label: "Ödendi", color: "bg-green-500/20 text-green-400 border-green-500/30" },
};

export default function InvoicesPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [customerFilter, setCustomerFilter] = useState<string>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);

  useEffect(() => {
    const invoicesRef = ref(db, "Invoices");
    const customersRef = ref(db, "Customers");

    const unsubInvoices = onValue(invoicesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Invoice, "id">),
        }));
        setInvoices(list.sort((a, b) => b.createdAt - a.createdAt));
      } else {
        setInvoices([]);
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

    return () => { unsubInvoices(); unsubCustomers(); };
  }, []);

  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch = invoice.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      invoice.customerName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || invoice.paymentStatus === statusFilter;
    const matchesCustomer = customerFilter === "all" || invoice.customerId === customerFilter;
    return matchesSearch && matchesStatus && matchesCustomer;
  });

  const handleDelete = async () => {
    if (!invoiceToDelete) return;
    try {
      // Find and delete associated payments
      const paymentsRef = ref(db, "Payments");
      const paymentsSnapshot = await get(paymentsRef);
      if (paymentsSnapshot.exists()) {
        const payments = paymentsSnapshot.val();
        const deletePromises: Promise<void>[] = [];
        
        Object.entries(payments).forEach(([paymentId, payment]) => {
          if ((payment as Payment).invoiceId === invoiceToDelete.id) {
            deletePromises.push(remove(ref(db, `Payments/${paymentId}`)));
          }
        });
        
        if (deletePromises.length > 0) {
          await Promise.all(deletePromises);
        }
      }

      // Delete invoice
      await remove(ref(db, `Invoices/${invoiceToDelete.id}`));
      toast({ title: "Başarılı", description: "Fatura ve ilişkili ödemeler silindi" });
    } catch (error) {
      console.error(error);
      toast({ title: "Hata", description: "Silme işlemi başarısız", variant: "destructive" });
    }
    setDeleteDialogOpen(false);
    setInvoiceToDelete(null);
  };

  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  const formatDate = (timestamp: number) => new Date(timestamp).toLocaleDateString("tr-TR");

  const isOverdue = (invoice: Invoice) => {
    return invoice.paymentStatus !== "paid" && invoice.dueDate < Date.now();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Faturalar</h1>
          <p className="text-muted-foreground">Faturalarınızı görüntüleyin ve yönetin</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/invoices/new?fromQuote=true">
              <FileText className="mr-2 h-4 w-4" />
              Tekliften Oluştur
            </Link>
          </Button>
          <Button asChild>
            <Link href="/invoices/new">
              <Plus className="mr-2 h-4 w-4" />
              Yeni Fatura
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Fatura ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Ödeme Durumu" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Durumlar</SelectItem>
            <SelectItem value="unpaid">Ödenmedi</SelectItem>
            <SelectItem value="partial">Kısmi Ödendi</SelectItem>
            <SelectItem value="paid">Ödendi</SelectItem>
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
              <TableHead>Fatura No</TableHead>
              <TableHead>Müşteri</TableHead>
              <TableHead>Tutar</TableHead>
              <TableHead>Ödenen</TableHead>
              <TableHead>Kalan</TableHead>
              <TableHead>Ödeme Durumu</TableHead>
              <TableHead>Vade Tarihi</TableHead>
              <TableHead className="w-[70px]">Aksiyonlar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">Yükleniyor...</TableCell>
              </TableRow>
            ) : filteredInvoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  {search || statusFilter !== "all" || customerFilter !== "all" ? "Sonuç bulunamadı" : "Henüz fatura eklenmemiş"}
                </TableCell>
              </TableRow>
            ) : (
              filteredInvoices.map((invoice) => (
                <TableRow key={invoice.id} className={cn(isOverdue(invoice) && "bg-red-500/5")}>
                  <TableCell className="font-medium">{invoice.invoiceNumber}</TableCell>
                  <TableCell>{invoice.customerName}</TableCell>
                  <TableCell>{formatCurrency(invoice.total, invoice.currency)}</TableCell>
                  <TableCell>{formatCurrency(invoice.paidAmount || 0, invoice.currency)}</TableCell>
                  <TableCell className={cn(invoice.total - (invoice.paidAmount || 0) > 0 && "text-orange-400")}>
                    {formatCurrency(invoice.total - (invoice.paidAmount || 0), invoice.currency)}
                  </TableCell>
                  <TableCell>
                    <Badge className={statusConfig[invoice.paymentStatus]?.color}>
                      {statusConfig[invoice.paymentStatus]?.label}
                    </Badge>
                  </TableCell>
                  <TableCell className={cn(isOverdue(invoice) && "text-red-400")}>
                    {formatDate(invoice.dueDate)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/invoices/${invoice.id}`}>
                            <Eye className="mr-2 h-4 w-4" />
                            Görüntüle
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/invoices/${invoice.id}/edit`}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Düzenle
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => { setInvoiceToDelete(invoice); setDeleteDialogOpen(true); }}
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Faturayı Sil</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{invoiceToDelete?.invoiceNumber}&quot; numaralı faturayı silmek istediğinize emin misiniz?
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
