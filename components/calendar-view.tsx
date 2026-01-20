"use client";

import { Appointment } from "@/lib/types";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addDays,
  startOfDay,
  parseISO,
  isWithinInterval,
} from "date-fns";
import { tr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CalendarViewProps {
  view: "month" | "week" | "day";
  date: Date;
  appointments: Appointment[];
  onDateChange: (date: Date) => void;
  onAddAppointment: (date: Date) => void;
  onEditAppointment: (appointment: Appointment) => void;
}

export function CalendarView({
  view,
  date,
  appointments,
  onDateChange,
  onAddAppointment,
  onEditAppointment,
}: CalendarViewProps) {
  const navigate = (direction: "prev" | "next") => {
    if (view === "month") {
      const newDate = new Date(date);
      newDate.setMonth(date.getMonth() + (direction === "next" ? 1 : -1));
      onDateChange(newDate);
    } else if (view === "week") {
      const newDate = addDays(date, direction === "next" ? 7 : -7);
      onDateChange(newDate);
    } else {
      const newDate = addDays(date, direction === "next" ? 1 : -1);
      onDateChange(newDate);
    }
  };

  const renderMonthView = () => {
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const dateFormat = "d";
    const rows = [];
    let days = [];
    let day = startDate;
    let formattedDate = "";

    // Header days (Mon, Tue...)
    const weekDays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
    const headerRow = (
      <div className="grid grid-cols-7 mb-2" key="header">
        {weekDays.map((d) => (
          <div key={d} className="text-center text-sm font-medium text-muted-foreground py-2">
            {d}
          </div>
        ))}
      </div>
    );

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        formattedDate = format(day, dateFormat);
        const cloneDay = day;
        
        const daysAppointments = appointments.filter((appt) => 
          appt.date === format(cloneDay, "yyyy-MM-dd")
        );

        days.push(
          <div
            key={day.toString()}
            className={cn(
              "min-h-[120px] p-2 border border-border bg-card relative group transition-colors hover:bg-accent/50",
              !isSameMonth(day, monthStart) && "text-muted-foreground bg-muted/20",
              isSameDay(day, new Date()) && "bg-primary/5 ring-1 ring-primary"
            )}
            onClick={() => onAddAppointment(cloneDay)}
          >
            <div className="flex justify-between items-start">
              <span className="text-sm font-medium">{formattedDate}</span>
            </div>
            <div className="mt-2 space-y-1">
              {daysAppointments.map((appt) => (
                <div
                  key={appt.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditAppointment(appt);
                  }}
                  className={cn(
                    "text-xs px-2 py-1 rounded truncate cursor-pointer hover:opacity-80",
                    getColorClass(appt.color)
                  )}
                >
                  {appt.startTime} {appt.title}
                </div>
              ))}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="grid grid-cols-7" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return (
      <>
        {headerRow}
        <div className="rounded-lg overflow-hidden border border-border">
          {rows}
        </div>
      </>
    );
  };

  const renderWeekView = () => {
    const startDate = startOfWeek(date, { weekStartsOn: 1 });
    const endDate = endOfWeek(date, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    // Time slots (08:00 - 20:00)
    const hours = Array.from({ length: 13 }, (_, i) => i + 8);

    return (
      <div className="border border-border rounded-lg overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-8 border-b border-border bg-muted/30">
          <div className="p-4 text-center border-r border-border text-sm font-medium text-muted-foreground">Saat</div>
          {days.map((d) => (
            <div key={d.toString()} className={cn(
                "p-4 text-center border-r border-border last:border-0",
                isSameDay(d, new Date()) && "bg-primary/10"
            )}>
              <div className="text-xs text-muted-foreground">{format(d, "EEE", { locale: tr })}</div>
              <div className="font-semibold">{format(d, "d")}</div>
            </div>
          ))}
        </div>
        
        {/* Grid */}
        <div className="max-h-[600px] overflow-y-auto">
          {hours.map((hour) => (
            <div key={hour} className="grid grid-cols-8 min-h-[60px] border-b border-border last:border-0">
              <div className="p-2 text-xs text-muted-foreground border-r border-border text-center">
                {hour}:00
              </div>
              {days.map((d) => {
                const dayString = format(d, "yyyy-MM-dd");
                const hourAppointments = appointments.filter(a => {
                   const startH = parseInt(a.startTime.split(':')[0]);
                   return a.date === dayString && startH === hour;
                });

                return (
                  <div 
                    key={`${d}-${hour}`} 
                    className="border-r border-border last:border-0 relative hover:bg-accent/50 transition-colors p-1"
                    onClick={() => {
                        const newDate = new Date(d);
                        newDate.setHours(hour);
                        onAddAppointment(newDate);
                    }}
                  >
                    {hourAppointments.map(appt => (
                         <div
                         key={appt.id}
                         onClick={(e) => {
                           e.stopPropagation();
                           onEditAppointment(appt);
                         }}
                         className={cn(
                           "text-[10px] p-1 rounded cursor-pointer mb-1",
                           getColorClass(appt.color)
                         )}
                       >
                         {appt.startTime} - {appt.title}
                       </div>
                    ))}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderDayView = () => {
    const hours = Array.from({ length: 13 }, (_, i) => i + 8);
    
    return (
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/30 text-center font-medium">
          {format(date, "d MMMM yyyy EEEE", { locale: tr })}
        </div>
        <div className="max-h-[600px] overflow-y-auto">
             {hours.map((hour) => {
                 const dayString = format(date, "yyyy-MM-dd");
                 const hourAppointments = appointments.filter(a => {
                    const startH = parseInt(a.startTime.split(':')[0]);
                    return a.date === dayString && startH === hour;
                 });

                 return (
                    <div key={hour} className="grid grid-cols-[100px_1fr] min-h-[80px] border-b border-border">
                         <div className="p-4 text-sm text-muted-foreground border-r border-border flex items-center justify-center">
                             {hour}:00
                         </div>
                         <div 
                            className="p-2 relative hover:bg-accent/50 transition-colors space-y-2"
                            onClick={() => {
                                const newDate = new Date(date);
                                newDate.setHours(hour);
                                onAddAppointment(newDate);
                            }}
                         >
                             {hourAppointments.map(appt => (
                                 <div
                                 key={appt.id}
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   onEditAppointment(appt);
                                 }}
                                 className={cn(
                                   "text-sm p-2 rounded cursor-pointer flex justify-between items-center",
                                   getColorClass(appt.color)
                                 )}
                               >
                                 <span>{appt.startTime} - {appt.endTime} {appt.title}</span>
                                 {appt.customerName && <span className="opacity-70 text-xs">({appt.customerName})</span>}
                               </div>
                             ))}
                         </div>
                    </div>
                 )
             })}
        </div>
      </div>
    )
  };

  return (
    <div className="space-y-4">
      {/* Navigation Bar */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold capitalize text-foreground">
          {view === 'month' && format(date, "MMMM yyyy", { locale: tr })}
          {view === 'week' && "Bu Hafta"}
          {view === 'day' && "Bugün"}
        </h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => navigate("prev")}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" onClick={() => onDateChange(new Date())}>
            Bugün
          </Button>
          <Button variant="outline" size="icon" onClick={() => navigate("next")}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {view === "month" && renderMonthView()}
      {view === "week" && renderWeekView()}
      {view === "day" && renderDayView()}
    </div>
  );
}

function getColorClass(color: string) {
  switch (color) {
    case "blue": return "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200 border border-blue-200 dark:border-blue-800";
    case "green": return "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-200 border border-green-200 dark:border-green-800";
    case "red": return "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-200 border border-red-200 dark:border-red-800";
    case "purple": return "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-200 border border-purple-200 dark:border-purple-800";
    case "orange": return "bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-200 border border-orange-200 dark:border-orange-800";
    default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200";
  }
}
