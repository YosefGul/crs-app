"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, Clock } from "lucide-react";
import type { Appointment } from "@/lib/types";

interface UpcomingAppointmentsProps {
  appointments: Appointment[];
  loading?: boolean;
}

export function UpcomingAppointments({ appointments, loading }: UpcomingAppointmentsProps) {
  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-card-foreground">Yaklaşan Randevular</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start gap-3">
              <Skeleton className="w-10 h-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-card-foreground">Yaklaşan Randevular</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {appointments.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Yaklaşan randevu bulunmuyor
          </p>
        ) : (
          appointments.map((appointment) => (
            <div key={appointment.id} className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-card-foreground truncate">
                  {appointment.title}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {appointment.customerName || "Müşteri"}
                </p>
                <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                  <span>{new Date(appointment.date).toLocaleDateString("tr-TR")}</span>
                  <Clock className="w-3 h-3" />
                  <span>{appointment.startTime}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
