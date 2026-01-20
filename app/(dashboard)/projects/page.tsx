"use client";

import { useEffect, useState } from "react";
import { ref, onValue, remove, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Project, Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Eye, Calendar, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

export default function ProjectsPage() {
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  useEffect(() => {
    const projectsRef = ref(db, "Projects");
    const settingsRef = ref(db, "Settings");

    const unsubProjects = onValue(projectsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.entries(data).map(([id, value]) => ({
          id,
          ...(value as Omit<Project, "id">),
        }));
        setProjects(list.sort((a, b) => b.createdAt - a.createdAt));
      } else {
        setProjects([]);
      }
      setLoading(false);
    });

    get(settingsRef).then((snapshot) => {
        if(snapshot.exists()) setSettings(snapshot.val());
    });

    return () => unsubProjects();
  }, []);

  const getStatusColor = (statusLabel: string) => {
    const status = settings?.projectStatuses?.find(s => s.label === statusLabel);
    return status ? `bg-${status.color}-500` : "bg-gray-500";
  };

  const filteredProjects = projects.filter(p => {
    const matchSearch = p.title.toLowerCase().includes(search.toLowerCase()) || 
                        p.customerName.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === "all" || p.type === typeFilter;
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    return matchSearch && matchType && matchStatus;
  });

  const handleDelete = async () => {
    if (!projectToDelete) return;
    try {
      // Note: Ideally delete related documents from Storage too, but for MVP we skip
      await remove(ref(db, `Projects/${projectToDelete.id}`));
      toast({ title: "Başarılı", description: "Proje silindi" });
    } catch (error) {
      toast({ title: "Hata", description: "Silme işlemi başarısız", variant: "destructive" });
    }
    setDeleteDialogOpen(false);
    setProjectToDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Projeler & Teşvikler</h1>
          <p className="text-muted-foreground">Devam eden danışmanlık projeleri</p>
        </div>
        <Button asChild>
          <Link href="/projects/new">
            <Plus className="mr-2 h-4 w-4" />
            Yeni Proje
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Proje veya müşteri ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Proje Türü" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="all">Tüm Türler</SelectItem>
                {settings?.projectTypes?.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
            </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Durum" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="all">Tüm Durumlar</SelectItem>
                {settings?.projectStatuses?.map(s => (
                    <SelectItem key={s.label} value={s.label}>{s.label}</SelectItem>
                ))}
            </SelectContent>
        </Select>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {filteredProjects.map(project => (
            <Card key={project.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                        <Badge variant="outline" className="mb-2">{project.type}</Badge>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="-mt-2 -mr-2">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                    <Link href={`/projects/${project.id}`}>
                                        <Eye className="mr-2 h-4 w-4" /> Görüntüle
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-destructive" onClick={() => { setProjectToDelete(project); setDeleteDialogOpen(true); }}>
                                    <Trash2 className="mr-2 h-4 w-4" /> Sil
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <CardTitle className="line-clamp-1 text-lg">
                        <Link href={`/projects/${project.id}`} className="hover:underline">
                            {project.title}
                        </Link>
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <Building2 className="mr-2 h-4 w-4" />
                        <span className="truncate">{project.customerName}</span>
                    </div>
                    
                    <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">İlerleme</span>
                            <span className="font-medium">%{project.progress}</span>
                        </div>
                        <Progress value={project.progress} className="h-2" />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t text-sm">
                        <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${getStatusColor(project.status)}`} />
                            <span>{project.status}</span>
                        </div>
                        {project.deadline && (
                            <div className="flex items-center text-muted-foreground" title="Son Başvuru">
                                <Calendar className="mr-1 h-3 w-3" />
                                {format(project.deadline, "d MMM", { locale: tr })}
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        ))}
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Projeyi Sil</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{projectToDelete?.title}&quot; projesini silmek istediğinize emin misiniz?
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
