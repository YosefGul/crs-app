"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ref, push, update, remove, get } from "firebase/database";
import { database } from "@/lib/firebase";
import { Appointment, Customer } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { CalendarIcon, Trash2 } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment?: Appointment | null;
  initialDate?: Date;
}

export function AppointmentModal({
  isOpen,
  onClose,
  appointment,
  initialDate,
}: AppointmentModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // Form states
  const [title, setTitle] = useState("");
  const [customerId, setCustomerId] = useState<string>("none");
  const [date, setDate] = useState<Date | undefined>(initialDate || new Date());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [reminder, setReminder] = useState<Appointment["reminder"]>("none");
  const [color, setColor] = useState<Appointment["color"]>("blue");

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      const customersRef = ref(database, "Customers");
      const snapshot = await get(customersRef);
      if (snapshot.exists()) {
        const data = snapshot.val();
        const customersList = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Customer, "id">),
        }));
        setCustomers(customersList);
      }
    };
    fetchCustomers();
  }, []);

  // Initialize form when appointment changes
  useEffect(() => {
    if (appointment) {
      setTitle(appointment.title);
      setCustomerId(appointment.customerId || "none");
      setDate(new Date(appointment.date));
      setStartTime(appointment.startTime);
      setEndTime(appointment.endTime);
      setLocation(appointment.location || "");
      setDescription(appointment.description || "");
      setReminder(appointment.reminder || "none");
      setColor(appointment.color);
    } else {
      resetForm();
      if (initialDate) setDate(initialDate);
    }
  }, [appointment, initialDate, isOpen]);

  const resetForm = () => {
    setTitle("");
    setCustomerId("none");
    setStartTime("09:00");
    setEndTime("10:00");
    setLocation("");
    setDescription("");
    setReminder("none");
    setColor("blue");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !date) return;

    // Time validation
    if (startTime >= endTime) {
      toast({
        title: "Hata",
        description: "Bitiş saati başlangıç saatinden sonra olmalıdır.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const selectedCustomer = customers.find((c) => c.id === customerId);
      
      const appointmentData: any = {
        title,
        customerId: customerId === "none" ? null : customerId,
        customerName: selectedCustomer?.name || null,
        date: format(date, "yyyy-MM-dd"),
        startTime,
        endTime,
        location,
        description,
        reminder,
        color,
        createdBy: user.uid,
      };

      if (appointment) {
        // Update
        const appointmentRef = ref(database, `Appointments/${appointment.id}`);
        await update(appointmentRef, appointmentData);
        toast({ title: "Başarılı", description: "Randevu güncellendi." });
      } else {
        // Create
        const appointmentsRef = ref(database, "Appointments");
        const newAppointmentRef = push(appointmentsRef);
        await update(newAppointmentRef, {
          ...appointmentData,
          id: newAppointmentRef.key,
          createdAt: Date.now(),
        });
        toast({ title: "Başarılı", description: "Randevu oluşturuldu." });
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast({
        title: "Hata",
        description: "Bir hata oluştu.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!appointment) return;
    if (!confirm("Bu randevuyu silmek istediğinize emin misiniz?")) return;

    setLoading(true);
    try {
      const appointmentRef = ref(database, `Appointments/${appointment.id}`);
      await remove(appointmentRef);
      toast({ title: "Başarılı", description: "Randevu silindi." });
      onClose();
    } catch (error) {
      toast({
        title: "Hata",
        description: "Silme işlemi başarısız.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>
            {appointment ? "Randevu Düzenle" : "Yeni Randevu"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label>Başlık *</Label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Toplantı başlığı"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Tarih *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "d MMMM yyyy") : <span>Tarih seç</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="grid gap-2">
              <Label>Müşteri</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Müşteri seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Seçiniz</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Başlangıç *</Label>
              <Input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Bitiş *</Label>
              <Input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Konum / Online Link</Label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ofis veya Google Meet linki"
            />
          </div>

          <div className="grid gap-2">
            <Label>Açıklama</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notlar..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Hatırlatıcı</Label>
              <Select value={reminder} onValueChange={(v: any) => setReminder(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Yok</SelectItem>
                  <SelectItem value="15min">15 dk önce</SelectItem>
                  <SelectItem value="1hour">1 saat önce</SelectItem>
                  <SelectItem value="1day">1 gün önce</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Renk</Label>
              <Select value={color} onValueChange={(v: any) => setColor(v)}>
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full bg-${color}-500`} />
                    <span className="capitalize">{
                        color === 'blue' ? 'Mavi' :
                        color === 'green' ? 'Yeşil' :
                        color === 'red' ? 'Kırmızı' :
                        color === 'purple' ? 'Mor' :
                        'Turuncu'
                    }</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blue">Mavi</SelectItem>
                  <SelectItem value="green">Yeşil</SelectItem>
                  <SelectItem value="red">Kırmızı</SelectItem>
                  <SelectItem value="purple">Mor</SelectItem>
                  <SelectItem value="orange">Turuncu</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            {appointment && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={loading}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Sil
              </Button>
            )}
            <div className="flex gap-2 ml-auto">
              <Button type="button" variant="outline" onClick={onClose}>
                İptal
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Kaydediliyor..." : "Kaydet"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
