"use client";

import { useMemo } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
  defaultDropAnimationSideEffects,
  DropAnimation,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Task } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format, parseISO, isBefore, startOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import { useState } from "react";
import { createPortal } from "react-dom";

interface KanbanBoardProps {
  tasks: Task[];
  onTaskMove: (taskId: string, newStatus: Task["status"]) => void;
  onEditTask: (task: Task) => void;
}

type TaskStatus = "todo" | "in_progress" | "done";

const columns: { id: TaskStatus; title: string }[] = [
  { id: "todo", title: "Yapılacak" },
  { id: "in_progress", title: "Devam Eden" },
  { id: "done", title: "Tamamlandı" },
];

export function KanbanBoard({ tasks, onTaskMove, onEditTask }: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const tasksByStatus = useMemo(() => {
    const acc: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };
    tasks.forEach((task) => {
        if (acc[task.status]) {
            acc[task.status].push(task);
        }
    });
    return acc;
  }, [tasks]);

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeTask = tasks.find((t) => t.id === activeId);
    if (!activeTask) return;

    if (columns.some((col) => col.id === overId)) {
      if (activeTask.status !== overId) {
        onTaskMove(activeId, overId as TaskStatus);
      }
      return;
    }

    const overTask = tasks.find((t) => t.id === overId);
    if (overTask && activeTask.status !== overTask.status) {
      onTaskMove(activeId, overTask.status);
    }
  };

  const dropAnimation: DropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: {
          opacity: "0.5",
        },
      },
    }),
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
    >
      <div className="flex gap-4 h-full overflow-x-auto pb-4">
        {columns.map((col) => (
          <div key={col.id} className="flex-1 min-w-[300px] flex flex-col bg-muted/20 rounded-lg border border-border">
            <div className="p-4 font-semibold text-sm flex items-center justify-between border-b border-border bg-card/50 rounded-t-lg">
              {col.title}
              <Badge variant="secondary" className="ml-2">
                {tasksByStatus[col.id].length}
              </Badge>
            </div>
            
            <div className="flex-1 p-2 space-y-2 overflow-y-auto min-h-[100px]">
              <SortableContext
                items={tasksByStatus[col.id].map((t) => t.id)}
                strategy={verticalListSortingStrategy}
                id={col.id}
              >
                {tasksByStatus[col.id].map((task) => (
                  <SortableTaskCard key={task.id} task={task} onClick={() => onEditTask(task)} />
                ))}
              </SortableContext>
              {tasksByStatus[col.id].length === 0 && (
                 <div className="h-full flex items-center justify-center text-xs text-muted-foreground italic">
                    Görev yok
                 </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {createPortal(
        <DragOverlay dropAnimation={dropAnimation}>
          {activeId ? (
            <TaskCard task={tasks.find((t) => t.id === activeId)!} />
          ) : null}
        </DragOverlay>,
        document.body
      )}
    </DndContext>
  );
}

function SortableTaskCard({ task, onClick }: { task: Task; onClick?: () => void }) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: "Task",
      task,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
    >
      <TaskCard task={task} />
    </div>
  );
}

function TaskCard({ task }: { task: Task }) {
  const isOverdue = task.status !== "done" && isBefore(parseISO(task.dueDate), startOfDay(new Date()));

  return (
    <Card className="cursor-grab active:cursor-grabbing hover:border-primary/50 transition-colors shadow-sm bg-card">
      <CardContent className="p-3 space-y-2">
        <div className="flex justify-between items-start gap-2">
          <span className="font-medium text-sm line-clamp-2">{task.title}</span>
          <PriorityBadge priority={task.priority} />
        </div>
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
             <span className={cn(isOverdue && "text-red-500 font-medium")}>
                {format(parseISO(task.dueDate), "d MMM", { locale: tr })}
             </span>
          </div>
          {task.customerName && (
             <span className="truncate max-w-[100px] bg-secondary px-1.5 py-0.5 rounded text-[10px]">
                {task.customerName}
             </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PriorityBadge({ priority }: { priority: Task["priority"] }) {
  const variants = {
    low: "bg-gray-100 text-gray-700 hover:bg-gray-100/80 dark:bg-gray-800 dark:text-gray-300",
    normal: "bg-blue-100 text-blue-700 hover:bg-blue-100/80 dark:bg-blue-900/30 dark:text-blue-300",
    high: "bg-orange-100 text-orange-700 hover:bg-orange-100/80 dark:bg-orange-900/30 dark:text-orange-300",
    urgent: "bg-red-100 text-red-700 hover:bg-red-100/80 dark:bg-red-900/30 dark:text-red-300",
  };

  const labels = {
    low: "Düşük",
    normal: "Normal",
    high: "Yüksek",
    urgent: "Acil",
  };

  return (
    <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 border-0", variants[priority])}>
      {labels[priority]}
    </Badge>
  );
}