"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Customer } from "@/lib/types";

interface RecentCustomersProps {
  customers: Customer[];
  loading?: boolean;
}

export function RecentCustomers({ customers, loading }: RecentCustomersProps) {
  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-card-foreground">Son Eklenen Müşteriler</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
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
        <CardTitle className="text-card-foreground">Son Eklenen Müşteriler</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {customers.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Henüz müşteri eklenmemiş
          </p>
        ) : (
          customers.map((customer) => (
            <div key={customer.id} className="flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarFallback className="bg-primary/10 text-primary">
                  {customer.name.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-card-foreground truncate">
                  {customer.name}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {customer.company || customer.email}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {new Date(customer.createdAt).toLocaleDateString("tr-TR")}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
