"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ref, onValue, remove, get } from "firebase/database";
import { database } from "@/lib/firebase";
import type {
  Customer,
  CustomerActivity,
  Quote,
  Invoice,
  Payment,
  CustomerCategory,
} from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { CustomerModal } from "@/components/customers/customer-modal";
import { ActivityModal } from "@/components/customers/activity-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  ArrowLeft,
  Pencil,
  Trash2,
  Plus,
  Phone,
  Mail,
  MapPin,
  Building2,
  FileText,
  PhoneCall,
  MessageSquare,
  Users,
  StickyNote,
} from "lucide-react";
import Link from "next/link";

const categoryColors: Record<CustomerCategory, string> = {
  VIP: "bg-amber-500/20 text-amber-400",
  Potansiyel: "bg-blue-500/20 text-blue-400",
  Aktif: "bg-green-500/20 text-green-400",
  Pasif: "bg-gray-500/20 text-gray-400",
};

const activityIcons: Record<string, typeof PhoneCall> = {
  call: PhoneCall,
  email: MessageSquare,
  meeting: Users,
  note: StickyNote,
};

const activityLabels: Record<string, string> = {
  call: "Arama",
  email: "Email",
  meeting: "Toplantı",
  note: "Not",
};

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const customerId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [activities, setActivities] = useState<CustomerActivity[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    const customerRef = ref(database, `Customers/${customerId}`);
    const activitiesRef = ref(database, "CustomerActivities");
    const quotesRef = ref(database, "Quotes");
    const invoicesRef = ref(database, "Invoices");
    const paymentsRef = ref(database, "Payments");

    const unsubCustomer = onValue(customerRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setCustomer({ id: customerId, ...data });
      } else {
        setCustomer(null);
      }
      setLoading(false);
    });

    const unsubActivities = onValue(activitiesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({
            id,
            ...(value as Omit<CustomerActivity, "id">),
          }))
          .filter((a) => a.customerId === customerId)
          .sort((a, b) => b.date - a.date);
        setActivities(list);
      } else {
        setActivities([]);
      }
    });

    const unsubQuotes = onValue(quotesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({
            id,
            ...(value as Omit<Quote, "id">),
          }))
          .filter((q) => q.customerId === customerId);
        setQuotes(list);
      } else {
        setQuotes([]);
      }
    });

    const unsubInvoices = onValue(invoicesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({
            id,
            ...(value as Omit<Invoice, "id">),
          }))
          .filter((i) => i.customerId === customerId);
        setInvoices(list);
      } else {
        setInvoices([]);
      }
    });

    const unsubPayments = onValue(paymentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, value]) => ({
            id,
            ...(value as Omit<Payment, "id">),
          }))
          .filter((p) => p.customerId === customerId);
        setPayments(list);
      } else {
        setPayments([]);
      }
    });

    return () => {
      unsubCustomer();
      unsubActivities();
      unsubQuotes();
      unsubInvoices();
      unsubPayments();
    };
  }, [customerId]);

  const handleDelete = async () => {
    try {
      const db = database;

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
      router.push("/customers");
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast({
        title: "Hata",
        description: "Müşteri silinirken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  const formatCurrency = (amount: number, currency: string = "TL") => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || "₺"}${amount.toLocaleString("tr-TR")}`;
  };

  const totalSales = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalInvoiced = invoices.reduce((sum, i) => sum + i.total, 0);
  const remainingDebt = totalInvoiced - totalSales;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="space-y-6">
        <Link
          href="/customers"
          className="inline-flex items-center text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Müşterilere Dön
        </Link>
        <Card className="bg-card border-border p-8 text-center">
          <p className="text-muted-foreground">Müşteri bulunamadı</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/customers"
        className="inline-flex items-center text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Müşterilere Dön
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Info Card */}
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-card-foreground">Müşteri Bilgileri</CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setEditModalOpen(true)}
                className="border-border text-card-foreground"
              >
                <Pencil className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDeleteDialogOpen(true)}
                className="border-border text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-card-foreground">{customer.name}</h2>
              {customer.categories && customer.categories.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {customer.categories.map((cat) => (
                    <Badge key={cat} variant="secondary" className={categoryColors[cat]}>
                      {cat}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-border">
              <div className="flex items-center gap-3 text-card-foreground">
                <Mail className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">{customer.email}</span>
              </div>
              {customer.phone && (
                <div className="flex items-center gap-3 text-card-foreground">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{customer.phone}</span>
                </div>
              )}
              {customer.company && (
                <div className="flex items-center gap-3 text-card-foreground">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{customer.company}</span>
                </div>
              )}
              {customer.taxNumber && (
                <div className="flex items-center gap-3 text-card-foreground">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Vergi No: {customer.taxNumber}</span>
                </div>
              )}
              {customer.address && (
                <div className="flex items-start gap-3 text-card-foreground">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <span className="text-sm">{customer.address}</span>
                </div>
              )}
            </div>

            {customer.notes && (
              <div className="pt-4 border-t border-border">
                <p className="text-sm text-muted-foreground">{customer.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tabs Section */}
        <div className="lg:col-span-2 space-y-6">
          <Tabs defaultValue="activities" className="w-full">
            <TabsList className="bg-secondary border border-border">
              <TabsTrigger value="activities" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Aktiviteler
              </TabsTrigger>
              <TabsTrigger value="quotes" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Teklifler
              </TabsTrigger>
              <TabsTrigger value="invoices" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Faturalar
              </TabsTrigger>
              <TabsTrigger value="payments" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Ödemeler
              </TabsTrigger>
            </TabsList>

            <TabsContent value="activities" className="mt-4">
              <Card className="bg-card border-border">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-card-foreground">Aktiviteler</CardTitle>
                  <Button
                    onClick={() => setActivityModalOpen(true)}
                    size="sm"
                    className="bg-primary text-primary-foreground"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Aktivite Ekle
                  </Button>
                </CardHeader>
                <CardContent>
                  {activities.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Henüz aktivite eklenmemiş
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {activities.map((activity) => {
                        const Icon = activityIcons[activity.type] || StickyNote;
                        return (
                          <div
                            key={activity.id}
                            className="flex gap-4 p-4 rounded-lg bg-secondary/50"
                          >
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="bg-primary/10 text-primary">
                                  {activityLabels[activity.type]}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {new Date(activity.date).toLocaleDateString("tr-TR")}
                                </span>
                              </div>
                              <h4 className="text-sm font-medium text-card-foreground mt-1">
                                {activity.title}
                              </h4>
                              {activity.description && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  {activity.description}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="quotes" className="mt-4">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-card-foreground">Teklifler</CardTitle>
                </CardHeader>
                <CardContent>
                  {quotes.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Henüz teklif bulunmuyor
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border">
                          <TableHead className="text-muted-foreground">Teklif No</TableHead>
                          <TableHead className="text-muted-foreground">Başlık</TableHead>
                          <TableHead className="text-muted-foreground text-right">Tutar</TableHead>
                          <TableHead className="text-muted-foreground">Durum</TableHead>
                          <TableHead className="text-muted-foreground">Tarih</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {quotes.map((quote) => (
                          <TableRow key={quote.id} className="border-border">
                            <TableCell className="text-card-foreground font-medium">
                              {quote.quoteNumber}
                            </TableCell>
                            <TableCell className="text-card-foreground">{quote.title}</TableCell>
                            <TableCell className="text-card-foreground text-right">
                              {formatCurrency(quote.total, quote.currency)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={
                                  quote.status === "approved"
                                    ? "bg-green-500/20 text-green-400"
                                    : quote.status === "rejected"
                                    ? "bg-red-500/20 text-red-400"
                                    : quote.status === "sent"
                                    ? "bg-blue-500/20 text-blue-400"
                                    : "bg-gray-500/20 text-gray-400"
                                }
                              >
                                {quote.status === "approved"
                                  ? "Onaylandı"
                                  : quote.status === "rejected"
                                  ? "Reddedildi"
                                  : quote.status === "sent"
                                  ? "Gönderildi"
                                  : "Taslak"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {new Date(quote.createdAt).toLocaleDateString("tr-TR")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="invoices" className="mt-4">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-card-foreground">Faturalar</CardTitle>
                </CardHeader>
                <CardContent>
                  {invoices.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Henüz fatura bulunmuyor
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border">
                          <TableHead className="text-muted-foreground">Fatura No</TableHead>
                          <TableHead className="text-muted-foreground text-right">Tutar</TableHead>
                          <TableHead className="text-muted-foreground">Ödeme Durumu</TableHead>
                          <TableHead className="text-muted-foreground">Vade Tarihi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.map((invoice) => (
                          <TableRow key={invoice.id} className="border-border">
                            <TableCell className="text-card-foreground font-medium">
                              {invoice.invoiceNumber}
                            </TableCell>
                            <TableCell className="text-card-foreground text-right">
                              {formatCurrency(invoice.total, invoice.currency)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={
                                  invoice.paymentStatus === "paid"
                                    ? "bg-green-500/20 text-green-400"
                                    : invoice.paymentStatus === "partial"
                                    ? "bg-amber-500/20 text-amber-400"
                                    : "bg-red-500/20 text-red-400"
                                }
                              >
                                {invoice.paymentStatus === "paid"
                                  ? "Ödendi"
                                  : invoice.paymentStatus === "partial"
                                  ? "Kısmi"
                                  : "Ödenmedi"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {new Date(invoice.dueDate).toLocaleDateString("tr-TR")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="payments" className="mt-4">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-card-foreground">Ödemeler</CardTitle>
                </CardHeader>
                <CardContent>
                  {payments.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Henüz ödeme bulunmuyor
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border">
                          <TableHead className="text-muted-foreground">Tarih</TableHead>
                          <TableHead className="text-muted-foreground">Fatura No</TableHead>
                          <TableHead className="text-muted-foreground text-right">Tutar</TableHead>
                          <TableHead className="text-muted-foreground">Yöntem</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.map((payment) => (
                          <TableRow key={payment.id} className="border-border">
                            <TableCell className="text-muted-foreground">
                              {new Date(payment.date).toLocaleDateString("tr-TR")}
                            </TableCell>
                            <TableCell className="text-card-foreground font-medium">
                              {payment.invoiceId}
                            </TableCell>
                            <TableCell className="text-card-foreground text-right">
                              {formatCurrency(payment.amount, payment.currency)}
                            </TableCell>
                            <TableCell className="text-card-foreground">
                              {payment.method}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Summary Card */}
          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Toplam Satış</p>
                  <p className="text-2xl font-bold text-card-foreground">
                    {formatCurrency(totalInvoiced)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Toplam Ödenen</p>
                  <p className="text-2xl font-bold text-green-500">
                    {formatCurrency(totalSales)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Kalan Borç</p>
                  <p className={`text-2xl font-bold ${remainingDebt > 0 ? "text-red-500" : "text-card-foreground"}`}>
                    {formatCurrency(remainingDebt)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <CustomerModal
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        customer={customer}
      />

      <ActivityModal
        open={activityModalOpen}
        onOpenChange={setActivityModalOpen}
        customerId={customerId}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-card-foreground">Müşteriyi Sil</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              "{customer.name}" adlı müşteriyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border text-card-foreground">İptal</AlertDialogCancel>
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
  );
}
