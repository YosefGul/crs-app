"use client";

import { useState, useEffect } from "react";
import { ref, onValue, remove, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Service, Quote } from "@/lib/types";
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
import { ServiceModal } from "@/components/services/service-modal";
import { Plus, Search, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSearchParams } from "next/navigation";
import Loading from "./loading";

export default function ServicesPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null);

  useEffect(() => {
    const servicesRef = ref(db, "Services");
    const unsubscribe = onValue(servicesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const servicesList = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Service, "id">),
        }));
        setServices(servicesList.sort((a, b) => b.createdAt - a.createdAt));
      } else {
        setServices([]);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredServices = services.filter((service) =>
    service.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleEdit = (service: Service) => {
    setSelectedService(service);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!serviceToDelete) return;
    
    try {
      // Check if service is used in draft quotes
      const quotesRef = ref(db, "Quotes");
      const snapshot = await get(quotesRef);
      
      let usedInDrafts = 0;
      if (snapshot.exists()) {
        const quotes = Object.values(snapshot.val()) as Quote[];
        quotes.forEach((quote) => {
          if (quote.status === "draft") {
            const usesService = quote.items?.some((item) => item.serviceId === serviceToDelete.id);
            if (usesService) usedInDrafts++;
          }
        });
      }

      if (usedInDrafts > 0) {
        const confirmMessage = `"${serviceToDelete.name}" hizmeti ${usedInDrafts} taslak teklifte kullanılıyor. Yine de silmek istiyor musunuz?`;
        if (!confirm(confirmMessage)) return;
      }

      await remove(ref(db, `Services/${serviceToDelete.id}`));
      toast({ title: "Başarılı", description: "Hizmet silindi" });
    } catch (error) {
      toast({ title: "Hata", description: "Silme işlemi başarısız", variant: "destructive" });
    }
    setDeleteDialogOpen(false);
    setServiceToDelete(null);
  };

  const formatCurrency = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { TL: "₺", USD: "$", EUR: "€" };
    return `${symbols[currency] || ""}${amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Hizmetler</h1>
          <p className="text-muted-foreground">Sunduğunuz hizmetleri yönetin</p>
        </div>
        <Button onClick={() => { setSelectedService(null); setModalOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" />
          Yeni Hizmet
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Hizmet ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hizmet Adı</TableHead>
              <TableHead>Açıklama</TableHead>
              <TableHead>Varsayılan Fiyat</TableHead>
              <TableHead>Para Birimi</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="w-[70px]">Aksiyonlar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  Yükleniyor...
                </TableCell>
              </TableRow>
            ) : filteredServices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  {search ? "Sonuç bulunamadı" : "Henüz hizmet eklenmemiş"}
                </TableCell>
              </TableRow>
            ) : (
              filteredServices.map((service) => (
                <TableRow key={service.id}>
                  <TableCell className="font-medium">{service.name}</TableCell>
                  <TableCell className="text-muted-foreground max-w-[200px] truncate">
                    {service.description || "-"}
                  </TableCell>
                  <TableCell>{formatCurrency(service.defaultPrice, service.currency)}</TableCell>
                  <TableCell>{service.currency}</TableCell>
                  <TableCell>
                    <Badge variant={service.isActive ? "default" : "secondary"}>
                      {service.isActive ? "Aktif" : "Pasif"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(service)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Düzenle
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => { setServiceToDelete(service); setDeleteDialogOpen(true); }}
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

      <ServiceModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        service={selectedService}
        onSuccess={() => {}}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hizmeti Sil</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{serviceToDelete?.name}&quot; hizmetini silmek istediğinize emin misiniz?
              Bu işlem geri alınamaz.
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
