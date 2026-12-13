"use client";

import { useState } from "react";

import {
  MobileMenuButton,
  RoleBadge,
  Sidebar,
  type ShellUser,
} from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function AppShell({
  user,
  schoolName,
  children,
}: {
  user: ShellUser;
  schoolName: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        user={user}
        schoolName={schoolName}
        open={open}
        onClose={() => setOpen(false)}
      />

      <div className={cn("flex min-h-screen flex-col lg:pl-64")}>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200/60 bg-white px-4 backdrop-blur-md sm:px-6">
          <MobileMenuButton onClick={() => setOpen(true)} />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {schoolName}
            </p>
            <p className="text-[11px] text-slate-500">
              Plataforma inteligente de horários escolares
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <RoleBadge role={user.role} />
            </div>
            <div className="hidden h-6 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-2">
              <Avatar name={user.fullName} className="h-8 w-8" />
              <div className="hidden leading-tight sm:block">
                <p className="max-w-[180px] truncate text-xs font-medium text-slate-900">
                  {user.fullName}
                </p>
                <p className="max-w-[180px] truncate text-[11px] text-slate-500">
                  {user.email}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl space-y-6">{children}</div>
        </main>

        <footer className="mt-8 border-t border-slate-200/60 px-6 py-4 text-center text-[11px] text-slate-400">
          Horaria · Carga horária contada em períodos de 50 minutos
        </footer>
      </div>
    </div>
  );
}
