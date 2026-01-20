"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ref, onValue, update, remove } from "firebase/database";
import { database } from "@/lib/firebase";
import { Task } from "@/lib/types";
import { TaskModal } from "@/components/task-modal";
import { KanbanBoard } from "@/components/kanban-board";
import { Button } from "@/components/ui/button";
import { Plus, LayoutGrid, List as ListIcon, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { format, parseISO, isBefore, startOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function TasksPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  useEffect(() => {
    if (!user) return;
    const tasksRef = ref(database, "Tasks");
    const unsubscribe = onValue(tasksRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const taskList = Object.values(data) as Task[];
        taskList.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
        setTasks(taskList);
      } else {
        setTasks([]);
      }
    });

    return () => unsubscribe();
  }, [user]);

  const handleAddTask = () => {
    setSelectedTask(null);
    setIsModalOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setIsModalOpen(true);
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm("Bu görevi silmek istediğinize emin misiniz?")) return;
    try {
      const taskRef = ref(database, `Tasks/${taskId}`);
      await remove(taskRef);
      toast({ title: "Başarılı", description: "Görev silindi." });
    } catch (error) {
      toast({ title: "Hata", description: "Silme işlemi başarısız.", variant: "destructive" });
    }
  };

  const handleTaskMove = async (taskId: string, newStatus: Task["status"]) => {
    try {
      const taskRef = ref(database, `Tasks/${taskId}`);
      await update(taskRef, { status: newStatus });
    } catch (error) {
       console.error("Failed to update task status", error);
       toast({ title: "Hata", description: "Durum güncellenemedi.", variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-2rem)] gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Görevler</h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-muted rounded-lg p-1 border border-border">
            <Button
              variant={viewMode === "kanban" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("kanban")}
              className="px-3"
            >
              <LayoutGrid className="w-4 h-4 mr-2" />
              Kanban
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="px-3"
            >
              <ListIcon className="w-4 h-4 mr-2" />
              Liste
            </Button>
          </div>
          <Button onClick={handleAddTask}>
            <Plus className="w-4 h-4 mr-2" />
            Yeni Görev
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {viewMode === "kanban" ? (
          <KanbanBoard 
            tasks={tasks} 
            onTaskMove={handleTaskMove}
            onEditTask={handleEditTask}
          />
        ) : (
          <div className="rounded-md border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Başlık</TableHead>
                  <TableHead>Müşteri</TableHead>
                  <TableHead>Son Tarih</TableHead>
                  <TableHead>Öncelik</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead className="w-[100px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.length === 0 ? (
                   <TableRow>
                     <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                       Görev bulunamadı.
                     </TableCell>
                   </TableRow>
                ) : (
                    tasks.map((task) => {
                    const isOverdue = task.status !== "done" && isBefore(parseISO(task.dueDate), startOfDay(new Date()));
                    return (
                    <TableRow key={task.id}>
                        <TableCell className="font-medium">{task.title}</TableCell>
                        <TableCell>{task.customerName || "-"}</TableCell>
                        <TableCell className={cn(isOverdue && "text-red-500 font-medium")}>
                            {format(parseISO(task.dueDate), "d MMM yyyy", { locale: tr })}
                        </TableCell>
                        <TableCell>
                            <PriorityBadge priority={task.priority} />
                        </TableCell>
                        <TableCell>
                            <StatusBadge status={task.status} />
                        </TableCell>
                        <TableCell>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                    <MoreHorizontal className="w-4 h-4" />
                                </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEditTask(task)}>
                                    <Pencil className="w-4 h-4 mr-2" />
                                    Düzenle
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => handleDeleteTask(task.id)}
                                >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Sil
                                </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </TableCell>
                    </TableRow>
                    );
                    })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <TaskModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        task={selectedTask}
      />
    </div>
  );
}

function PriorityBadge({ priority }: { priority: Task["priority"] }) {
    const variants = {
      low: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
      normal: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
      high: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
      urgent: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    };
  
    const labels = {
      low: "Düşük",
      normal: "Normal",
      high: "Yüksek",
      urgent: "Acil",
    };
  
    return (
      <Badge variant="outline" className={cn("border-0 font-normal", variants[priority])}>
        {labels[priority]}
      </Badge>
    );
}

function StatusBadge({ status }: { status: Task["status"] }) {
    const labels = {
      todo: "Yapılacak",
      in_progress: "Devam Eden",
      done: "Tamamlandı",
    };

    return <span className="text-sm">{labels[status]}</span>;
}
