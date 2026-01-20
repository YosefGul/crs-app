"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { ref, onValue } from "firebase/database";
import { database } from "@/lib/firebase";
import { Appointment } from "@/lib/types";
import { CalendarView } from "@/components/calendar-view";
import { AppointmentModal } from "@/components/appointment-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { format, isAfter, isBefore, addDays, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function CalendarPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [date, setDate] = useState<Date>(new Date());
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [modalDate, setModalDate] = useState<Date | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    const appointmentsRef = ref(database, "Appointments");
    const unsubscribe = onValue(appointmentsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setAppointments(Object.values(data));
      } else {
        setAppointments([]);
      }
    });

    return () => unsubscribe();
  }, [user]);

  const handleAddAppointment = (date?: Date) => {
    setSelectedAppointment(null);
    setModalDate(date || new Date());
    setIsModalOpen(true);
  };

  const handleEditAppointment = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setModalDate(undefined);
    setIsModalOpen(true);
  };

  // Get upcoming appointments (next 7 days)
  const upcomingAppointments = appointments
    .filter((appt) => {
      const apptDate = parseISO(appt.date);
      const today = new Date();
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const nextWeek = addDays(startOfToday, 7);
      return (isAfter(apptDate, startOfToday) || appt.date === format(startOfToday, "yyyy-MM-dd")) && isBefore(apptDate, nextWeek);
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .slice(0, 5);

  return (
    <div className="flex h-[calc(100vh-2rem)] flex-col lg:flex-row gap-6">
      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Takvim</h1>
          <div className="flex items-center gap-4">
             <Tabs value={view} onValueChange={(v) => setView(v as any)}>
              <TabsList>
                <TabsTrigger value="month">Ay</TabsTrigger>
                <TabsTrigger value="week">Hafta</TabsTrigger>
                <TabsTrigger value="day">Gün</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button onClick={() => handleAddAppointment()}>
              <Plus className="w-4 h-4 mr-2" />
              Yeni Randevu
            </Button>
          </div>
        </div>

        <Card className="flex-1 overflow-hidden">
          <CardContent className="p-4 h-full overflow-y-auto">
            <CalendarView 
                view={view}
                date={date}
                appointments={appointments}
                onDateChange={setDate}
                onAddAppointment={handleAddAppointment}
                onEditAppointment={handleEditAppointment}
            />
          </CardContent>
        </Card>
      </div>

      {/* Sidebar */}
      <div className="w-full lg:w-80 space-y-6">
        <Card>
          <CardContent className="p-4 flex justify-center">
            <Calendar
              mode="single"
              selected={date}
              onSelect={(d) => d && setDate(d)}
              className="rounded-md border"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Yaklaşan Randevular</CardTitle>
          </CardHeader>
          <CardContent>
             <div className="space-y-4">
                {upcomingAppointments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Yaklaşan randevu yok.</p>
                ) : (
                    upcomingAppointments.map((appt) => (
                        <div 
                            key={appt.id} 
                            className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                            onClick={() => handleEditAppointment(appt)}
                        >
                            <div className={`w-2 h-10 rounded-full bg-${appt.color}-500`} />
                            <div className="flex-1 overflow-hidden">
                                <div className="font-medium text-sm truncate">{appt.title}</div>
                                <div className="text-xs text-muted-foreground">
                                    {format(parseISO(appt.date), "d MMM", { locale: tr })} • {appt.startTime}
                                </div>
                            </div>
                        </div>
                    ))
                )}
             </div>
             <Button 
                variant="outline" 
                className="w-full mt-4" 
                onClick={() => handleAddAppointment()}
             >
                <Plus className="w-4 h-4 mr-2" />
                Randevu Ekle
             </Button>
          </CardContent>
        </Card>
      </div>

      <AppointmentModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        appointment={selectedAppointment}
        initialDate={modalDate}
      />
    </div>
  );
}