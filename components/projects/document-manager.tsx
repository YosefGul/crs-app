"use client";

import { useState, useEffect } from "react";
import { ref as dbRef, push, onValue, remove, set } from "firebase/database";
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { ProjectDocument, Settings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Upload, File, Trash2, Download, ExternalLink, Loader2, Tag } from "lucide-react";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

interface DocumentManagerProps {
  projectId: string;
}

export function DocumentManager({ projectId }: DocumentManagerProps) {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [tag, setTag] = useState("");

  useEffect(() => {
    const docsRef = dbRef(db, "ProjectDocuments");
    const unsubscribe = onValue(docsRef, (snapshot) => {
      if (snapshot.exists()) {
        const list = Object.entries(snapshot.val())
          .map(([id, value]) => ({ id, ...(value as Omit<ProjectDocument, "id">) }))
          .filter(d => d.projectId === projectId)
          .sort((a, b) => b.uploadedAt - a.uploadedAt);
        setDocuments(list);
      } else {
        setDocuments([]);
      }
    });
    return () => unsubscribe();
  }, [projectId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      // 1. Upload to Storage
      const fileRef = storageRef(storage, `Projects/${projectId}/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);

      // 2. Save metadata to DB
      const docsRef = dbRef(db, "ProjectDocuments");
      const newDocRef = push(docsRef);
      await set(newDocRef, {
        projectId,
        name: file.name,
        url,
        type: file.type,
        size: file.size,
        tag: tag.trim() || "Genel",
        uploadedBy: "Kullanıcı", // Auth context could be used here
        uploadedAt: Date.now(),
      });

      toast({ title: "Başarılı", description: "Dosya yüklendi" });
      setTag(""); // Reset tag
    } catch (error) {
      console.error(error);
      toast({ title: "Hata", description: "Dosya yüklenemedi", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: ProjectDocument) => {
    if (!confirm("Bu dosyayı silmek istediğinize emin misiniz?")) return;

    try {
      // 1. Delete from Storage (Try/Catch in case file is missing but db record exists)
      try {
        const fileRef = storageRef(storage, `Projects/${projectId}/${doc.name}`); // Note: This assumes name matches path logic or we store full path. 
        // Better logic: Store storagePath in DB. For now let's try to extract or just delete DB record if strict path missing.
        // Actually, my upload path logic was `${Date.now()}_${file.name}` but I didn't store it. 
        // Workaround: We have the URL. We can delete by refFromURL or just keep the record.
        // Let's use refFromURL
        const fileRefFromUrl = storageRef(storage, doc.url);
        await deleteObject(fileRefFromUrl);
      } catch (e) {
        console.warn("Storage file might be already deleted or inaccessible", e);
      }

      // 2. Delete from DB
      await remove(dbRef(db, `ProjectDocuments/${doc.id}`));
      toast({ title: "Başarılı", description: "Dosya silindi" });
    } catch (error) {
      toast({ title: "Hata", description: "Silme işlemi başarısız", variant: "destructive" });
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 p-4 border rounded-lg bg-card">
        <div className="flex-1 space-y-2">
            <label className="text-sm font-medium">Etiket / Kategori</label>
            <div className="relative">
                <Tag className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                    value={tag} 
                    onChange={(e) => setTag(e.target.value)} 
                    placeholder="Örn: Başvuru Formu, Vergi Levhası..." 
                    className="pl-8"
                />
            </div>
        </div>
        <div className="flex-1 space-y-2">
            <label className="text-sm font-medium">Dosya Seç</label>
            <Input 
                type="file" 
                onChange={handleUpload} 
                disabled={uploading}
                className="cursor-pointer"
            />
        </div>
        {uploading && <Loader2 className="h-8 w-8 animate-spin text-primary mb-1" />}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dosya Adı</TableHead>
              <TableHead>Etiket</TableHead>
              <TableHead>Boyut</TableHead>
              <TableHead>Tarih</TableHead>
              <TableHead className="text-right">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
                <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        Henüz dosya yüklenmemiş.
                    </TableCell>
                </TableRow>
            ) : (
                documents.map((doc) => (
                <TableRow key={doc.id}>
                    <TableCell className="font-medium flex items-center gap-2">
                        <File className="h-4 w-4 text-blue-500" />
                        <a href={doc.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {doc.name}
                        </a>
                    </TableCell>
                    <TableCell>
                        <Badge variant="secondary">{doc.tag}</Badge>
                    </TableCell>
                    <TableCell>{formatSize(doc.size)}</TableCell>
                    <TableCell>{format(doc.uploadedAt, "d MMM yyyy HH:mm", { locale: tr })}</TableCell>
                    <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" asChild>
                                <a href={doc.url} target="_blank" rel="noopener noreferrer" download>
                                    <Download className="h-4 w-4" />
                                </a>
                            </Button>
                            <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(doc)}>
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
    </div>
  );
}
