"use client";

import { useEffect, useState, use } from "react";
import { ref, onValue, remove, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { Project, Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Pencil, Trash2, Calendar, Building2, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { ProjectForm } from "@/components/projects/project-form";
import { DocumentManager } from "@/components/projects/document-manager";
import { ProjectTasks } from "@/components/projects/project-tasks";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const [project, setProject] = useState<Project | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    const projectRef = ref(db, `Projects/${id}`);
    const settingsRef = ref(db, "Settings");

    const unsubProject = onValue(projectRef, (snapshot) => {
      if (snapshot.exists()) {
        setProject({ id, ...snapshot.val() });
      } else {
        setProject(null);
      }
      setLoading(false);
    });

    get(settingsRef).then((snapshot) => {
        if(snapshot.exists()) setSettings(snapshot.val());
    });

    return () => unsubProject();
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Bu projeyi silmek istediğinize emin misiniz?")) return;
    try {
        await remove(ref(db, `Projects/${id}`));
        toast({ title: "Başarılı", description: "Proje silindi" });
        router.push("/projects");
    } catch (e) {
        toast({ title: "Hata", description: "Silinemedi", variant: "destructive" });
    }
  };

  const getStatusColor = (statusLabel: string) => {
    const status = settings?.projectStatuses?.find(s => s.label === statusLabel);
    return status ? `bg-${status.color}-500` : "bg-gray-500";
  };

  if (loading) return <div>Yükleniyor...</div>;
  if (!project) return <div>Proje bulunamadı</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.back()}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">{project.title}</h1>
                <div className="flex items-center gap-2 text-muted-foreground text-sm mt-1">
                    <Building2 className="h-3 w-3" />
                    {project.customerName}
                    <span className="mx-1">•</span>
                    <Badge variant="secondary">{project.type}</Badge>
                </div>
            </div>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" /> Düzenle
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
                <Trash2 className="mr-2 h-4 w-4" /> Sil
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
            <Tabs defaultValue="overview">
                <CardHeader className="pb-0">
                    <TabsList>
                        <TabsTrigger value="overview">Genel Bakış</TabsTrigger>
                        <TabsTrigger value="documents">Dokümanlar</TabsTrigger>
                        <TabsTrigger value="tasks">Görevler</TabsTrigger>
                    </TabsList>
                </CardHeader>
                <CardContent className="pt-6">
                    <TabsContent value="overview" className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">Durum</span>
                                <div className="flex items-center gap-2 font-medium">
                                    <div className={`w-3 h-3 rounded-full ${getStatusColor(project.status)}`} />
                                    {project.status}
                                </div>
                            </div>
                            <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">İlerleme</span>
                                <div className="flex items-center gap-2">
                                    <Progress value={project.progress} className="h-2 w-24" />
                                    <span className="text-sm font-medium">%{project.progress}</span>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">Başlangıç</span>
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    {format(project.startDate, "d MMMM yyyy", { locale: tr })}
                                </div>
                            </div>
                            <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">Bitiş / Deadline</span>
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    {project.deadline ? format(project.deadline, "d MMMM yyyy", { locale: tr }) : "-"}
                                </div>
                            </div>
                            <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">Bütçe</span>
                                <div className="flex items-center gap-2">
                                    <Wallet className="h-4 w-4 text-muted-foreground" />
                                    {project.budget ? `${project.budget.toLocaleString()} TL` : "-"}
                                </div>
                            </div>
                        </div>

                        {project.description && (
                            <div className="pt-4 border-t">
                                <h3 className="font-medium mb-2">Açıklama</h3>
                                <p className="text-muted-foreground whitespace-pre-wrap">{project.description}</p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="documents">
                        <DocumentManager projectId={project.id} />
                    </TabsContent>

                    <TabsContent value="tasks">
                        <ProjectTasks projectId={project.id} />
                    </TabsContent>
                </CardContent>
            </Tabs>
        </Card>

        {/* Sidebar Info or Activity Log could go here */}
        <div className="space-y-6">
            <Card>
                <CardHeader><CardTitle>Hızlı Notlar</CardTitle></CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">Bu proje ile ilgili hızlı notlarınızı buraya alabilirsiniz (Gelecek özellik).</p>
                </CardContent>
            </Card>
        </div>
      </div>

      {/* Edit Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Projeyi Düzenle</DialogTitle></DialogHeader>
            <div className="py-4">
                {/* Reusing ProjectForm logic but slight hack for modal usage. 
                    Ideally ProjectForm handles both, but it has router.push inside.
                    For now, it will redirect to list on save, which is acceptable.
                */}
                <ProjectForm project={project} />
            </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
