"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ref, push, update, remove, get } from "firebase/database";
import { database } from "@/lib/firebase";
import { Task, Customer } from "@/lib/types";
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

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task?: Task | null;
  initialStatus?: Task["status"];
  projectId?: string; // New prop
}

export function TaskModal({
  isOpen,
  onClose,
  task,
  initialStatus = "todo",
  projectId,
}: TaskModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [customerId, setCustomerId] = useState<string>("none");
  const [dueDate, setDueDate] = useState<Date | undefined>(new Date());
  const [priority, setPriority] = useState<Task["priority"]>("normal");
  const [status, setStatus] = useState<Task["status"]>(initialStatus);

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      const customersRef = ref(database, "Customers");
      const snapshot = await get(customersRef);
      if (snapshot.exists()) {
        const data = snapshot.val();
        const customersData = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Customer, "id">),
        }));
        setCustomers(customersData);
      }
    };
    fetchCustomers();
  }, []);

  // Initialize form
  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || "");
      setCustomerId(task.customerId || "none");
      setDueDate(task.dueDate ? new Date(task.dueDate) : undefined);
      setPriority(task.priority);
      setStatus(task.status);
    } else {
      resetForm();
      if (initialStatus) setStatus(initialStatus);
    }
  }, [task, initialStatus, isOpen]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCustomerId("none");
    setDueDate(new Date());
    setPriority("normal");
    setStatus(initialStatus);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !dueDate) return;

    setLoading(true);
    try {
      const selectedCustomer = customers.find((c) => c.id === customerId);
      
      const taskData: any = {
        title,
        description,
        customerId: customerId === "none" ? null : customerId,
        customerName: selectedCustomer?.name || null,
        projectId: projectId || null, // Link to project
        dueDate: format(dueDate, "yyyy-MM-dd"),
        priority,
        status,
        createdBy: user.uid,
        updatedAt: Date.now(),
      };

      if (task) {
        // Update
        const taskRef = ref(database, `Tasks/${task.id}`);
        await update(taskRef, taskData);
        toast({ title: "Başarılı", description: "Görev güncellendi." });
      } else {
        // Create
        const tasksRef = ref(database, "Tasks");
        const newTaskRef = push(tasksRef);
        await update(newTaskRef, {
          ...taskData,
          id: newTaskRef.key,
          createdAt: Date.now(),
        });
        toast({ title: "Başarılı", description: "Görev oluşturuldu." });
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
    if (!task) return;
    if (!confirm("Bu görevi silmek istediğinize emin misiniz?")) return;

    setLoading(true);
    try {
      const taskRef = ref(database, `Tasks/${task.id}`);
      await remove(taskRef);
      toast({ title: "Başarılı", description: "Görev silindi." });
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
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {task ? "Görevi Düzenle" : "Yeni Görev"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label>Başlık *</Label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Görev başlığı"
            />
          </div>

          <div className="grid gap-2">
            <Label>Açıklama</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detaylar..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Müşteri</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seçiniz" />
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

            <div className="grid gap-2">
              <Label>Son Tarih</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !dueDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dueDate ? format(dueDate, "d MMM yyyy") : <span>Tarih seç</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dueDate}
                    onSelect={setDueDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Öncelik</Label>
              <Select value={priority} onValueChange={(v: any) => setPriority(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Düşük</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">Yüksek</SelectItem>
                  <SelectItem value="urgent">Acil</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Durum</Label>
              <Select value={status} onValueChange={(v: any) => setStatus(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">Yapılacak</SelectItem>
                  <SelectItem value="in_progress">Devam Eden</SelectItem>
                  <SelectItem value="done">Tamamlandı</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
             {task && (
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
