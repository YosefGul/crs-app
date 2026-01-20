"use client";

import React from "react"

import { useState } from "react";
import { ref, set, push } from "firebase/database";
import { database } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ActivityModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  onSuccess?: () => void;
}

const activityTypes = [
  { value: "call", label: "Arama" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Toplantı" },
  { value: "note", label: "Not" },
];

export function ActivityModal({
  open,
  onOpenChange,
  customerId,
  onSuccess,
}: ActivityModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    type: "call",
    title: "",
    description: "",
    date: new Date().toISOString().split("T")[0],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast({
        title: "Hata",
        description: "Başlık alanı zorunludur",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const activitiesRef = ref(database, "CustomerActivities");
      const newRef = push(activitiesRef);
      await set(newRef, {
        customerId,
        type: formData.type,
        title: formData.title,
        description: formData.description,
        date: new Date(formData.date).getTime(),
        createdBy: user?.uid || "",
        createdAt: Date.now(),
      });

      toast({
        title: "Başarılı",
        description: "Aktivite eklendi",
      });

      setFormData({
        type: "call",
        title: "",
        description: "",
        date: new Date().toISOString().split("T")[0],
      });

      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error("Error saving activity:", error);
      toast({
        title: "Hata",
        description: "Aktivite eklenirken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="text-card-foreground">Aktivite Ekle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-card-foreground">Tür</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => setFormData({ ...formData, type: value })}
            >
              <SelectTrigger className="bg-secondary border-border text-card-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                {activityTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title" className="text-card-foreground">
              Başlık *
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
              placeholder="Aktivite başlığı"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-card-foreground">
              Açıklama
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="bg-secondary border-border text-card-foreground resize-none"
              placeholder="Aktivite detayları..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date" className="text-card-foreground">
              Tarih
            </Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="bg-secondary border-border text-card-foreground"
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
            <Button
              type="submit"
              disabled={loading}
              className="bg-primary text-primary-foreground"
            >
              {loading ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
