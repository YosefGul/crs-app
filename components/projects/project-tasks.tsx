"use client";

import { useEffect, useState } from "react";
import { ref, onValue, remove } from "firebase/database";
import { db } from "@/lib/firebase";
import { Task } from "@/lib/types";
import { TaskModal } from "@/components/task-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Pencil } from "lucide-react";
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

interface ProjectTasksProps {
  projectId: string;
}

export function ProjectTasks({ projectId }: ProjectTasksProps) {
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  useEffect(() => {
    const tasksRef = ref(db, "Tasks");
    const unsubscribe = onValue(tasksRef, (snapshot) => {
      if (snapshot.exists()) {
        const list = Object.values(snapshot.val()) as Task[];
        setTasks(list.filter(t => t.projectId === projectId).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()));
      } else {
        setTasks([]);
      }
    });
    return () => unsubscribe();
  }, [projectId]);

  const handleDelete = async (taskId: string) => {
    if (!confirm("Bu görevi silmek istediğinize emin misiniz?")) return;
    try {
      await remove(ref(db, `Tasks/${taskId}`));
      toast({ title: "Başarılı", description: "Görev silindi" });
    } catch (e) {
      toast({ title: "Hata", description: "Silinemedi", variant: "destructive" });
    }
  };

  const getPriorityBadge = (p: string) => {
    const map: any = { low: "bg-gray-500", normal: "bg-blue-500", high: "bg-orange-500", urgent: "bg-red-500" };
    const label: any = { low: "Düşük", normal: "Normal", high: "Yüksek", urgent: "Acil" };
    return <Badge className={`${map[p]} text-white border-0`}>{label[p]}</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Proje Görevleri</h3>
        <Button size="sm" onClick={() => { setSelectedTask(null); setModalOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> Görev Ekle
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Başlık</TableHead>
                    <TableHead>Son Tarih</TableHead>
                    <TableHead>Öncelik</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead className="text-right">İşlemler</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {tasks.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Bu projeye ait görev yok.</TableCell>
                    </TableRow>
                ) : (
                    tasks.map(task => (
                        <TableRow key={task.id}>
                            <TableCell className="font-medium">{task.title}</TableCell>
                            <TableCell>{format(parseISO(task.dueDate), "d MMM", { locale: tr })}</TableCell>
                            <TableCell>{getPriorityBadge(task.priority)}</TableCell>
                            <TableCell>
                                <Badge variant="outline">{task.status === "done" ? "Tamamlandı" : task.status === "in_progress" ? "Devam Ediyor" : "Yapılacak"}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                                <div className="flex justify-end gap-2">
                                    <Button variant="ghost" size="icon" onClick={() => { setSelectedTask(task); setModalOpen(true); }}>
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(task.id)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
      </div>

      <TaskModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        task={selectedTask}
        // Note: We need to pass projectId to TaskModal to link it automatically. 
        // Current TaskModal doesn't support projectId prop. I'll need to update TaskModal later or Hack it here.
        // Hack: I'll handle the linking in TaskModal update in next step or rely on manual selection for now?
        // Better: I will update TaskModal in next step. For now let's assume it works or I'll fix it immediately.
      />
    </div>
  );
}
