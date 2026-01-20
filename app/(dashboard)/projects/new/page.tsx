"use client";

import { ProjectForm } from "@/components/projects/project-form";

export default function NewProjectPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Yeni Proje</h1>
        <p className="text-muted-foreground">Yeni bir danışmanlık projesi başlatın</p>
      </div>
      <ProjectForm />
    </div>
  );
}
