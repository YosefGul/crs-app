"use client";

import React from "react"

import { useState, useEffect } from "react";
import { ref, set, push, get } from "firebase/database";
import { database } from "@/lib/firebase";
import type { Customer, CustomerCategory } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

interface CustomerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSuccess?: () => void;
}

const defaultCategories: CustomerCategory[] = ["VIP", "Potansiyel", "Aktif", "Pasif"];

const categoryColors: Record<string, string> = {
  VIP: "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30",
  Potansiyel: "bg-blue-500/20 text-blue-400 hover:bg-blue-500/30",
  Aktif: "bg-green-500/20 text-green-400 hover:bg-green-500/30",
  Pasif: "bg-gray-500/20 text-gray-400 hover:bg-gray-500/30",
};

export function CustomerModal({
  open,
  onOpenChange,
  customer,
  onSuccess,
}: CustomerModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<string[]>(defaultCategories);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    taxNumber: "",
    address: "",
    categories: [] as string[],
    notes: "",
  });

  useEffect(() => {
    const categoriesRef = ref(database, 'Settings/categories');
    get(categoriesRef).then(snapshot => {
      if (snapshot.exists()) {
        setCategories(snapshot.val());
      }
    });
  }, []);

  useEffect(() => {
    if (customer) {
      setFormData({
        name: customer.name || "",
        email: customer.email || "",
        phone: customer.phone || "",
        company: customer.company || "",
        taxNumber: customer.taxNumber || "",
        address: customer.address || "",
        categories: customer.categories || [],
        notes: customer.notes || "",
      });
    } else {
      setFormData({
        name: "",
        email: "",
        phone: "",
        company: "",
        taxNumber: "",
        address: "",
        categories: [],
        notes: "",
      });
    }
  }, [customer, open]);

  const toggleCategory = (category: string) => {
    setFormData((prev) => ({
      ...prev,
      categories: prev.categories.includes(category)
        ? prev.categories.filter((c) => c !== category)
        : [...prev.categories, category],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim()) {
      toast({
        title: "Hata",
        description: "Ad Soyad ve Email alanları zorunludur",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // Check for duplicate email (only for new customers or if email changed)
      if (formData.email && (!customer || customer.email !== formData.email)) {
        const customersRef = ref(database, 'Customers');
        const snapshot = await get(customersRef);
        if (snapshot.exists()) {
          const customers = Object.entries(snapshot.val());
          const duplicate = customers.find(([id, c]) => 
            (c as any).email === formData.email && id !== customer?.id
          );
          if (duplicate) {
            toast({
              title: "Hata",
              description: "Bu email adresi başka bir müşteride kullanılıyor",
              variant: "destructive",
            });
            setLoading(false);
            return;
          }
        }
      }

      const now = Date.now();

      if (customer) {
        // Update existing customer
        const customerRef = ref(database, `Customers/${customer.id}`);
        await set(customerRef, {
          ...formData,
          createdAt: customer.createdAt,
          updatedAt: now,
        });
        toast({
          title: "Başarılı",
          description: "Müşteri bilgileri güncellendi",
        });
      } else {
        // Create new customer
        const customersRef = ref(database, "Customers");
        const newRef = push(customersRef);
        await set(newRef, {
          ...formData,
          createdAt: now,
          updatedAt: now,
        });
        toast({
          title: "Başarılı",
          description: "Yeni müşteri eklendi",
        });
      }

      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error("Error saving customer:", error);
      toast({
        title: "Hata",
        description: "Müşteri kaydedilirken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-card-foreground">
            {customer ? "Müşteri Düzenle" : "Yeni Müşteri"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-card-foreground">
              Ad Soyad *
            </Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="Müşteri adı"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-card-foreground">
              Email *
            </Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="ornek@email.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone" className="text-card-foreground">
              Telefon
            </Label>
            <Input
              id="phone"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="+90 555 123 4567"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company" className="text-card-foreground">
              Şirket Adı
            </Label>
            <Input
              id="company"
              value={formData.company}
              onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="Şirket adı"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="taxNumber" className="text-card-foreground">
              Vergi No
            </Label>
            <Input
              id="taxNumber"
              value={formData.taxNumber}
              onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="Vergi numarası"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="address" className="text-card-foreground">
              Adres
            </Label>
            <Textarea
              id="address"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="bg-secondary border-border text-card-foreground resize-none"
              placeholder="Adres"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-card-foreground">Kategoriler</Label>
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Badge
                  key={category}
                  variant="secondary"
                  className={`cursor-pointer transition-colors ${
                    formData.categories.includes(category as any)
                      ? categoryColors[category] || "bg-primary/20 text-primary hover:bg-primary/30"
                      : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                  }`}
                  onClick={() => toggleCategory(category)}
                >
                  {category}
                  {formData.categories.includes(category as any) && (
                    <X className="w-3 h-3 ml-1" />
                  )}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes" className="text-card-foreground">
              Notlar
            </Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="bg-secondary border-border text-card-foreground resize-none"
              placeholder="Müşteri hakkında notlar..."
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border text-card-foreground"
            >
              İptal
            </Button>
            <Button type="submit" disabled={loading} className="bg-primary text-primary-foreground">
              {loading ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
