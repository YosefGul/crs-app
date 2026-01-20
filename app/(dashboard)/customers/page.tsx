"use client";

import { useEffect, useState, useMemo } from "react";
import { ref, onValue, remove, get } from "firebase/database";
import { database } from "@/lib/firebase";
import type { Customer, CustomerCategory, Payment } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { CustomerModal } from "@/components/customers/customer-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Download,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Loading from "./loading";

const categoryColors: Record<CustomerCategory, string> = {
  VIP: "bg-amber-500/20 text-amber-400",
  Potansiyel: "bg-blue-500/20 text-blue-400",
  Aktif: "bg-green-500/20 text-green-400",
  Pasif: "bg-gray-500/20 text-gray-400",
};

const ITEMS_PER_PAGE = 10;

export default function CustomersPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "date" | "sales">("date");
  const [currentPage, setCurrentPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    const customersRef = ref(database, "Customers");
    const paymentsRef = ref(database, "Payments");

    const unsubCustomers = onValue(customersRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Customer, "id">),
        }));
        setCustomers(list);
      } else {
        setCustomers([]);
      }
      setLoading(false);
    });

    const unsubPayments = onValue(paymentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Payment, "id">),
        }));
        setPayments(list);
      } else {
        setPayments([]);
      }
    });

    return () => {
      unsubCustomers();
      unsubPayments();
    };
  }, []);

  const customerSales = useMemo(() => {
    const sales: Record<string, number> = {};
    payments.forEach((payment) => {
      if (!sales[payment.customerId]) {
        sales[payment.customerId] = 0;
      }
      sales[payment.customerId] += payment.amount;
    });
    return sales;
  }, [payments]);

  const filteredCustomers = useMemo(() => {
    let result = [...customers];

    // Search filter
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(searchLower) ||
          c.email.toLowerCase().includes(searchLower) ||
          c.company?.toLowerCase().includes(searchLower)
      );
    }

    // Category filter
    if (categoryFilter !== "all") {
      result = result.filter((c) =>
        c.categories?.includes(categoryFilter as CustomerCategory)
      );
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "sales":
          return (customerSales[b.id] || 0) - (customerSales[a.id] || 0);
        case "date":
        default:
          return b.createdAt - a.createdAt;
      }
    });

    return result;
  }, [customers, search, categoryFilter, sortBy, customerSales]);

  const totalPages = Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!customerToDelete) return;

    try {
      const db = database;
      const customerId = customerToDelete.id;

      // Get and delete related quotes
      const quotesRef = ref(db, 'Quotes');
      const quotesSnapshot = await get(quotesRef);
      if (quotesSnapshot.exists()) {
        const quotes = quotesSnapshot.val();
        for (const [quoteId, quote] of Object.entries(quotes)) {
          if ((quote as any).customerId === customerId) {
            await remove(ref(db, `Quotes/${quoteId}`));
          }
        }
      }

      // Get and delete related invoices and their payments
      const invoicesRef = ref(db, 'Invoices');
      const invoicesSnapshot = await get(invoicesRef);
      if (invoicesSnapshot.exists()) {
        const invoices = invoicesSnapshot.val();
        for (const [invoiceId, invoice] of Object.entries(invoices)) {
          if ((invoice as any).customerId === customerId) {
            // Delete payments for this invoice
            const paymentsRef = ref(db, 'Payments');
            const paymentsSnapshot = await get(paymentsRef);
            if (paymentsSnapshot.exists()) {
              const payments = paymentsSnapshot.val();
              for (const [paymentId, payment] of Object.entries(payments)) {
                if ((payment as any).invoiceId === invoiceId) {
                  await remove(ref(db, `Payments/${paymentId}`));
                }
              }
            }
            await remove(ref(db, `Invoices/${invoiceId}`));
          }
        }
      }

      // Delete customer activities
      const activitiesRef = ref(db, 'CustomerActivities');
      const activitiesSnapshot = await get(activitiesRef);
      if (activitiesSnapshot.exists()) {
        const activities = activitiesSnapshot.val();
        for (const [activityId, activity] of Object.entries(activities)) {
          if ((activity as any).customerId === customerId) {
            await remove(ref(db, `CustomerActivities/${activityId}`));
          }
        }
      }

      // Delete appointments linked to customer
      const appointmentsRef = ref(db, 'Appointments');
      const appointmentsSnapshot = await get(appointmentsRef);
      if (appointmentsSnapshot.exists()) {
        const appointments = appointmentsSnapshot.val();
        for (const [appointmentId, appointment] of Object.entries(appointments)) {
          if ((appointment as any).customerId === customerId) {
            await remove(ref(db, `Appointments/${appointmentId}`));
          }
        }
      }

      // Delete tasks linked to customer
      const tasksRef = ref(db, 'Tasks');
      const tasksSnapshot = await get(tasksRef);
      if (tasksSnapshot.exists()) {
        const tasks = tasksSnapshot.val();
        for (const [taskId, task] of Object.entries(tasks)) {
          if ((task as any).customerId === customerId) {
            await remove(ref(db, `Tasks/${taskId}`));
          }
        }
      }

      // Finally delete the customer
      const customerRef = ref(db, `Customers/${customerId}`);
      await remove(customerRef);
      toast({
        title: "Başarılı",
        description: "Müşteri ve ilişkili veriler silindi",
      });
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast({
        title: "Hata",
        description: "Müşteri silinirken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setDeleteDialogOpen(false);
      setCustomerToDelete(null);
    }
  };

  const exportToCSV = () => {
    const headers = ["Ad Soyad", "Email", "Telefon", "Şirket", "Kategoriler", "Toplam Satış"];
    const rows = filteredCustomers.map((c) => [
      c.name,
      c.email,
      c.phone || "",
      c.company || "",
      c.categories?.join(", ") || "",
      customerSales[c.id] || 0,
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "musteriler.csv";
    link.click();

    toast({
      title: "Başarılı",
      description: "Müşteri listesi dışa aktarıldı",
    });
  };

  const formatCurrency = (amount: number) => `₺${amount.toLocaleString("tr-TR")}`;

  return (
    <Suspense fallback={<Loading />}>
      {loading ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Card className="bg-card border-border p-6">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Müşteriler</h1>
              <p className="text-muted-foreground">
                {filteredCustomers.length} müşteri bulundu
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={exportToCSV}
                className="border-border text-card-foreground bg-transparent"
              >
                <Download className="w-4 h-4 mr-2" />
                Excel'e Aktar
              </Button>
              <Button
                onClick={() => {
                  setEditingCustomer(null);
                  setModalOpen(true);
                }}
                className="bg-primary text-primary-foreground"
              >
                <Plus className="w-4 h-4 mr-2" />
                Yeni Müşteri
              </Button>
            </div>
          </div>

          {/* Filters */}
          <Card className="bg-card border-border p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Ad, email veya şirket ara..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-10 bg-secondary border-border text-card-foreground"
                />
              </div>
              <Select
                value={categoryFilter}
                onValueChange={(value) => {
                  setCategoryFilter(value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="w-full md:w-40 bg-secondary border-border text-card-foreground">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Kategori" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="all">Tümü</SelectItem>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="Potansiyel">Potansiyel</SelectItem>
                  <SelectItem value="Aktif">Aktif</SelectItem>
                  <SelectItem value="Pasif">Pasif</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={sortBy}
                onValueChange={(value: "name" | "date" | "sales") => setSortBy(value)}
              >
                <SelectTrigger className="w-full md:w-40 bg-secondary border-border text-card-foreground">
                  <ArrowUpDown className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Sırala" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="date">Tarih</SelectItem>
                  <SelectItem value="name">İsim</SelectItem>
                  <SelectItem value="sales">Satış</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Card>

          {/* Table */}
          <Card className="bg-card border-border overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-muted-foreground">Ad Soyad</TableHead>
                    <TableHead className="text-muted-foreground">Email</TableHead>
                    <TableHead className="text-muted-foreground hidden md:table-cell">
                      Telefon
                    </TableHead>
                    <TableHead className="text-muted-foreground hidden lg:table-cell">
                      Şirket
                    </TableHead>
                    <TableHead className="text-muted-foreground hidden xl:table-cell">
                      Kategoriler
                    </TableHead>
                    <TableHead className="text-muted-foreground text-right">
                      Toplam Satış
                    </TableHead>
                    <TableHead className="text-muted-foreground text-right">
                      Aksiyonlar
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedCustomers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        <p className="text-muted-foreground">Müşteri bulunamadı</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedCustomers.map((customer) => (
                      <TableRow key={customer.id} className="border-border">
                        <TableCell className="font-medium text-card-foreground">
                          {customer.name}
                        </TableCell>
                        <TableCell className="text-card-foreground">
                          {customer.email}
                        </TableCell>
                        <TableCell className="text-card-foreground hidden md:table-cell">
                          {customer.phone || "-"}
                        </TableCell>
                        <TableCell className="text-card-foreground hidden lg:table-cell">
                          {customer.company || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {customer.categories?.map((cat) => (
                              <Badge
                                key={cat}
                                variant="secondary"
                                className={categoryColors[cat]}
                              >
                                {cat}
                              </Badge>
                            ))}
                            {(!customer.categories || customer.categories.length === 0) && (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-card-foreground font-medium">
                          {formatCurrency(customerSales[customer.id] || 0)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-card-foreground">
                                <span className="sr-only">Menü</span>
                                •••
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-card border-border">
                              <DropdownMenuItem asChild className="cursor-pointer">
                                <Link href={`/customers/${customer.id}`}>
                                  <Eye className="w-4 h-4 mr-2" />
                                  Görüntüle
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleEdit(customer)}
                                className="cursor-pointer"
                              >
                                <Pencil className="w-4 h-4 mr-2" />
                                Düzenle
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setCustomerToDelete(customer);
                                  setDeleteDialogOpen(true);
                                }}
                                className="cursor-pointer text-destructive focus:text-destructive"
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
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

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
                  {Math.min(currentPage * ITEMS_PER_PAGE, filteredCustomers.length)} /{" "}
                  {filteredCustomers.length}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="border-border text-card-foreground"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="border-border text-card-foreground"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <CustomerModal
            open={modalOpen}
            onOpenChange={setModalOpen}
            customer={editingCustomer}
          />

          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent className="bg-card border-border">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-card-foreground">
                  Müşteriyi Sil
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  "{customerToDelete?.name}" adlı müşteriyi silmek istediğinize emin misiniz?
                  Bu işlem geri alınamaz.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="border-border text-card-foreground">
                  İptal
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-destructive text-destructive-foreground"
                >
                  Sil
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </Suspense>
  );
}
