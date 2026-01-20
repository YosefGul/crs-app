"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ref, push, update, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Project, Customer, Settings } from "@/lib/types";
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
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, X } from "lucide-react";

interface ProjectFormProps {
  project?: Project | null;
}

const DEFAULT_SETTINGS = {
  projectTypes: ["KOSGEB Ar-Ge", "TÜBİTAK 1507", "Teknopark", "Ticaret Bak. Teşvik"],
  projectStatuses: [
    { label: "Hazırlık", color: "blue" },
    { label: "Başvuru Yapıldı", color: "orange" },
    { label: "Revizyon", color: "purple" },
    { label: "Onaylandı", color: "green" },
    { label: "Red", color: "red" },
    { label: "Tamamlandı", color: "gray" },
  ],
};

export function ProjectForm({ project }: ProjectFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    customerId: "",
    type: "",
    status: "",
    startDate: new Date().toISOString().split("T")[0],
    deadline: "",
    budget: "",
    description: "",
    progress: "0",
  });

  useEffect(() => {
    // Fetch Customers and Settings
    const fetchData = async () => {
      const customersRef = ref(db, "Customers");
      const settingsRef = ref(db, "Settings");

      const [customersSnap, settingsSnap] = await Promise.all([
        get(customersRef),
        get(settingsRef),
      ]);

      if (customersSnap.exists()) {
        const list = Object.entries(customersSnap.val()).map(([id, value]) => ({
          id,
          ...(value as Omit<Customer, "id">),
        }));
        setCustomers(list);
      }

      if (settingsSnap.exists()) {
        const data = settingsSnap.val();
        // Merge with defaults to ensure fields exist
        setSettings({
            ...data,
            projectTypes: data.projectTypes || DEFAULT_SETTINGS.projectTypes,
            projectStatuses: data.projectStatuses || DEFAULT_SETTINGS.projectStatuses
        });
      } else {
        // Fallback to defaults if no settings in DB
        setSettings(DEFAULT_SETTINGS as unknown as Settings);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const currentSettings = settings || (DEFAULT_SETTINGS as unknown as Settings);
    
    if (project) {
      setFormData({
        title: project.title,
        customerId: project.customerId,
        type: project.type,
        status: project.status,
        startDate: new Date(project.startDate).toISOString().split("T")[0],
        deadline: project.deadline ? new Date(project.deadline).toISOString().split("T")[0] : "",
        budget: project.budget?.toString() || "",
        description: project.description || "",
        progress: project.progress.toString(),
      });
    } else {
        // Set defaults for new project
        setFormData(prev => ({
            ...prev,
            type: prev.type || currentSettings.projectTypes[0],
            status: prev.status || currentSettings.projectStatuses[0].label
        }));
    }
  }, [project, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.customerId) {
      toast({ title: "Hata", description: "Proje adı ve müşteri zorunludur", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const customer = customers.find(c => c.id === formData.customerId);
      
      const projectData = {
        title: formData.title,
        customerId: formData.customerId,
        customerName: customer?.name || "Bilinmiyor",
        type: formData.type,
        status: formData.status,
        startDate: new Date(formData.startDate).getTime(),
        deadline: formData.deadline ? new Date(formData.deadline).getTime() : null,
        budget: parseFloat(formData.budget) || 0,
        description: formData.description,
        progress: parseInt(formData.progress),
        updatedAt: Date.now(),
      };

      if (project) {
        await update(ref(db, `Projects/${project.id}`), projectData);
        toast({ title: "Başarılı", description: "Proje güncellendi" });
      } else {
        await push(ref(db, "Projects"), { ...projectData, createdAt: Date.now() });
        toast({ title: "Başarılı", description: "Proje oluşturuldu" });
      }
      router.push("/projects");
    } catch (error) {
      console.error(error);
      toast({ title: "Hata", description: "Bir hata oluştu", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Proje Detayları</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Proje Adı *</Label>
              <Input 
                value={formData.title} 
                onChange={(e) => setFormData({...formData, title: e.target.value})} 
                placeholder="Örn: KOSGEB Ar-Ge Başvurusu"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Müşteri *</Label>
              <Select 
                value={formData.customerId} 
                onValueChange={(v) => setFormData({...formData, customerId: v})}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Müşteri seçin" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Proje Türü</Label>
              <Select 
                value={formData.type} 
                onValueChange={(v) => setFormData({...formData, type: v})}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Tür seçin" />
                </SelectTrigger>
                <SelectContent>
                  {settings?.projectTypes?.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Durum</Label>
              <Select 
                value={formData.status} 
                onValueChange={(v) => setFormData({...formData, status: v})}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Durum seçin" />
                </SelectTrigger>
                <SelectContent>
                  {settings?.projectStatuses?.map(s => (
                    <SelectItem key={s.label} value={s.label}>
                        <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full bg-${s.color}-500`} />
                            {s.label}
                        </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Başlangıç Tarihi</Label>
              <Input 
                type="date"
                value={formData.startDate} 
                onChange={(e) => setFormData({...formData, startDate: e.target.value})} 
              />
            </div>

            <div className="space-y-2">
              <Label>Bitiş / Deadline</Label>
              <Input 
                type="date"
                value={formData.deadline} 
                onChange={(e) => setFormData({...formData, deadline: e.target.value})} 
              />
            </div>

            <div className="space-y-2">
              <Label>Bütçe (Opsiyonel)</Label>
              <Input 
                type="number"
                value={formData.budget} 
                onChange={(e) => setFormData({...formData, budget: e.target.value})} 
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label>İlerleme (%)</Label>
              <div className="flex items-center gap-4">
                <Input 
                    type="range" 
                    min="0" 
                    max="100" 
                    step="5"
                    className="flex-1"
                    value={formData.progress} 
                    onChange={(e) => setFormData({...formData, progress: e.target.value})} 
                />
                <span className="w-12 text-right font-medium">%{formData.progress}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Açıklama / Notlar</Label>
            <Textarea 
                rows={4}
                value={formData.description} 
                onChange={(e) => setFormData({...formData, description: e.target.value})} 
                placeholder="Proje detayları..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()}>
                <X className="mr-2 h-4 w-4" /> İptal
            </Button>
            <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Kaydet
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
