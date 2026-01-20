"use client";

import { useEffect, useState } from "react";
import { ref, onValue, set, get } from "firebase/database";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { database, storage } from "@/lib/firebase";
import { Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Plus, Upload, Loader2 } from "lucide-react";
import Image from "next/image";

const DEFAULT_SETTINGS: Settings = {
  company: {
    name: "",
    email: "",
    phone: "",
    address: "",
    taxOffice: "",
    taxNumber: "",
  },
  defaults: {
    taxRate: 20,
    currency: "TL",
  },
  categories: ["VIP", "Potansiyel", "Aktif", "Pasif"],
  paymentMethods: ["Nakit", "Banka Transferi", "Kredi Kartı", "Çek"],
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

export default function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Local state for list inputs
  const [newCategory, setNewCategory] = useState("");
  const [newMethod, setNewMethod] = useState("");
  const [newProjectType, setNewProjectType] = useState("");
  const [newStatusLabel, setNewStatusLabel] = useState("");
  const [newStatusColor, setNewStatusColor] = useState("blue");

  useEffect(() => {
    const settingsRef = ref(database, "Settings");
    
    const unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setSettings({
            ...DEFAULT_SETTINGS,
            ...data,
            categories: data.categories || DEFAULT_SETTINGS.categories,
            paymentMethods: data.paymentMethods || DEFAULT_SETTINGS.paymentMethods,
            projectTypes: data.projectTypes || DEFAULT_SETTINGS.projectTypes,
            projectStatuses: data.projectStatuses || DEFAULT_SETTINGS.projectStatuses,
        });
      } else {
        set(settingsRef, DEFAULT_SETTINGS);
        setSettings(DEFAULT_SETTINGS);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await set(ref(database, "Settings"), settings);
      toast({ title: "Başarılı", description: "Ayarlar kaydedildi." });
    } catch (error) {
      toast({ title: "Hata", description: "Kaydedilemedi.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileRef = storageRef(storage, `Settings/company/logo`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      setSettings(prev => ({ ...prev, company: { ...prev.company, logo: url } }));
      toast({ title: "Başarılı", description: "Logo yüklendi." });
    } catch (error) {
      toast({ title: "Hata", description: "Logo yüklenemedi.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  // ... (Previous helper functions: addCategory, removeCategory, addPaymentMethod, removePaymentMethod)
  const addCategory = () => {
    if (!newCategory.trim()) return;
    setSettings(prev => ({ ...prev, categories: [...prev.categories, newCategory.trim()] }));
    setNewCategory("");
  };

  const removeCategory = (index: number) => {
    setSettings(prev => ({
        ...prev,
        categories: prev.categories.filter((_, i) => i !== index)
    }));
  };

  const addPaymentMethod = () => {
    if (!newMethod.trim()) return;
    setSettings(prev => ({ ...prev, paymentMethods: [...prev.paymentMethods, newMethod.trim()] }));
    setNewMethod("");
  };

  const removePaymentMethod = (index: number) => {
     setSettings(prev => ({
        ...prev,
        paymentMethods: prev.paymentMethods.filter((_, i) => i !== index)
    }));
  };

  const addProjectType = () => {
    if (!newProjectType.trim()) return;
    setSettings(prev => ({ ...prev, projectTypes: [...prev.projectTypes, newProjectType.trim()] }));
    setNewProjectType("");
  };

  const removeProjectType = (index: number) => {
    setSettings(prev => ({
        ...prev,
        projectTypes: prev.projectTypes.filter((_, i) => i !== index)
    }));
  };

  const addProjectStatus = () => {
    if (!newStatusLabel.trim()) return;
    setSettings(prev => ({ 
        ...prev, 
        projectStatuses: [...prev.projectStatuses, { label: newStatusLabel.trim(), color: newStatusColor }] 
    }));
    setNewStatusLabel("");
    setNewStatusColor("blue");
  };

  const removeProjectStatus = (index: number) => {
    setSettings(prev => ({
        ...prev,
        projectStatuses: prev.projectStatuses.filter((_, i) => i !== index)
    }));
  };

  if (loading) {
     return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Ayarlar</h1>
        <Button onClick={handleSave} disabled={saving}>
           {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
           {saving ? "Kaydediliyor..." : "Tümünü Kaydet"}
        </Button>
      </div>

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList>
          <TabsTrigger value="company">Şirket Bilgileri</TabsTrigger>
          <TabsTrigger value="defaults">Varsayılanlar</TabsTrigger>
          <TabsTrigger value="categories">Kategoriler</TabsTrigger>
          <TabsTrigger value="methods">Ödeme Yöntemleri</TabsTrigger>
          <TabsTrigger value="projects">Proje Tanımları</TabsTrigger>
        </TabsList>

        {/* ... (Previous Tabs: company, defaults, categories, methods - Keeping them as they were, just inserting new tab content below) */}
        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle>Şirket Profiliniz</CardTitle>
              <CardDescription>Faturalarda ve tekliflerde görünecek bilgiler.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-6">
                 <div className="space-y-2">
                    <Label>Şirket Logosu</Label>
                    <div className="flex items-center gap-4">
                        <div className="w-24 h-24 border rounded-lg flex items-center justify-center relative overflow-hidden bg-muted">
                            {settings.company.logo ? (
                                <Image src={settings.company.logo} alt="Logo" fill className="object-cover" />
                            ) : (
                                <span className="text-muted-foreground text-xs">Logo Yok</span>
                            )}
                        </div>
                        <div className="space-y-2">
                             <Input 
                                type="file" 
                                accept="image/*" 
                                onChange={handleLogoUpload} 
                                disabled={uploading}
                                className="w-full max-w-xs"
                             />
                             {uploading && <div className="text-xs text-muted-foreground">Yükleniyor...</div>}
                        </div>
                    </div>
                 </div>
                 
                 <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Şirket Adı</Label>
                        <Input 
                            value={settings.company.name} 
                            onChange={(e) => setSettings({...settings, company: {...settings.company, name: e.target.value}})}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Telefon</Label>
                            <Input 
                                value={settings.company.phone} 
                                onChange={(e) => setSettings({...settings, company: {...settings.company, phone: e.target.value}})}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Email</Label>
                            <Input 
                                value={settings.company.email} 
                                onChange={(e) => setSettings({...settings, company: {...settings.company, email: e.target.value}})}
                            />
                        </div>
                    </div>
                 </div>
              </div>

              <div className="space-y-2">
                 <Label>Adres</Label>
                 <Textarea 
                    rows={3}
                    value={settings.company.address} 
                    onChange={(e) => setSettings({...settings, company: {...settings.company, address: e.target.value}})}
                 />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                 <div className="space-y-2">
                     <Label>Vergi Dairesi</Label>
                     <Input 
                        value={settings.company.taxOffice} 
                        onChange={(e) => setSettings({...settings, company: {...settings.company, taxOffice: e.target.value}})}
                    />
                 </div>
                 <div className="space-y-2">
                     <Label>Vergi No</Label>
                     <Input 
                        value={settings.company.taxNumber} 
                        onChange={(e) => setSettings({...settings, company: {...settings.company, taxNumber: e.target.value}})}
                    />
                 </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="defaults">
            <Card>
                <CardHeader>
                    <CardTitle>Sistem Varsayılanları</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 max-w-md">
                     <div className="space-y-2">
                        <Label>Varsayılan KDV Oranı (%)</Label>
                        <Input 
                            type="number"
                            value={settings.defaults.taxRate}
                            onChange={(e) => setSettings({...settings, defaults: {...settings.defaults, taxRate: parseFloat(e.target.value) || 0 }})}
                        />
                     </div>
                     <div className="space-y-2">
                        <Label>Varsayılan Para Birimi</Label>
                        <Select 
                            value={settings.defaults.currency} 
                            onValueChange={(v: any) => setSettings({...settings, defaults: {...settings.defaults, currency: v}})}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="TL">Türk Lirası (₺)</SelectItem>
                                <SelectItem value="USD">Amerikan Doları ($)</SelectItem>
                                <SelectItem value="EUR">Euro (€)</SelectItem>
                            </SelectContent>
                        </Select>
                     </div>
                </CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="categories">
            <Card>
                <CardHeader>
                    <CardTitle>Müşteri Kategorileri</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex gap-2">
                        <Input 
                            placeholder="Yeni kategori adı..." 
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addCategory()}
                        />
                        <Button onClick={addCategory}><Plus className="w-4 h-4" /></Button>
                    </div>
                    <div className="space-y-2">
                        {settings.categories.map((cat, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                                <span>{cat}</span>
                                <Button variant="ghost" size="icon" onClick={() => removeCategory(idx)}>
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="methods">
            <Card>
                <CardHeader>
                    <CardTitle>Ödeme Yöntemleri</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex gap-2">
                        <Input 
                            placeholder="Yeni ödeme yöntemi..." 
                            value={newMethod}
                            onChange={(e) => setNewMethod(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addPaymentMethod()}
                        />
                        <Button onClick={addPaymentMethod}><Plus className="w-4 h-4" /></Button>
                    </div>
                    <div className="space-y-2">
                        {settings.paymentMethods.map((method, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                                <span>{method}</span>
                                <Button variant="ghost" size="icon" onClick={() => removePaymentMethod(idx)}>
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </TabsContent>

        {/* --- Tab 5: Projects --- */}
        <TabsContent value="projects">
            <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Proje Türleri (Programlar)</CardTitle>
                        <CardDescription>Danışmanlık verdiğiniz programlar.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex gap-2">
                            <Input 
                                placeholder="Örn: KOSGEB Ar-Ge" 
                                value={newProjectType}
                                onChange={(e) => setNewProjectType(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addProjectType()}
                            />
                            <Button onClick={addProjectType}><Plus className="w-4 h-4" /></Button>
                        </div>
                        <div className="space-y-2">
                            {settings.projectTypes.map((type, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                                    <span>{type}</span>
                                    <Button variant="ghost" size="icon" onClick={() => removeProjectType(idx)}>
                                        <Trash2 className="w-4 h-4 text-destructive" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Proje Durumları</CardTitle>
                        <CardDescription>İş akışınızdaki aşamalar ve renkleri.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex gap-2">
                            <Input 
                                placeholder="Örn: Hakem Atandı" 
                                value={newStatusLabel}
                                onChange={(e) => setNewStatusLabel(e.target.value)}
                                className="flex-1"
                            />
                            <Select value={newStatusColor} onValueChange={setNewStatusColor}>
                                <SelectTrigger className="w-24">
                                    <div className={`w-4 h-4 rounded-full bg-${newStatusColor}-500`} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="blue"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-blue-500"/>Mavi</div></SelectItem>
                                    <SelectItem value="green"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500"/>Yeşil</div></SelectItem>
                                    <SelectItem value="red"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500"/>Kırmızı</div></SelectItem>
                                    <SelectItem value="orange"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-500"/>Turuncu</div></SelectItem>
                                    <SelectItem value="purple"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-purple-500"/>Mor</div></SelectItem>
                                    <SelectItem value="gray"><div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-gray-500"/>Gri</div></SelectItem>
                                </SelectContent>
                            </Select>
                            <Button onClick={addProjectStatus}><Plus className="w-4 h-4" /></Button>
                        </div>
                        <div className="space-y-2">
                            {settings.projectStatuses.map((status, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-3 h-3 rounded-full bg-${status.color}-500`} />
                                        <span>{status.label}</span>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => removeProjectStatus(idx)}>
                                        <Trash2 className="w-4 h-4 text-destructive" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </TabsContent>

      </Tabs>
    </div>
  );
}