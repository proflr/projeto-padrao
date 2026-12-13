import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/brand/logo";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/session";
import { getSchoolSettings } from "@/lib/data/settings";
import { isSupabaseConfigured } from "@/lib/env";

function StandaloneMessage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-500">{description}</p>
            <form action={signOut} className="pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Sair
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default async function AuthenticatedLayout({
  children,
}: LayoutProps<"/">) {
  // Toda a área autenticada depende da requisição (sessão e dados do banco).
  await connection();

  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const session = await getSessionUser();

  if (!session) {
    redirect("/login");
  }

  if (!session.profile) {
    return (
      <StandaloneMessage
        title="Perfil não encontrado"
        description="Sua conta de autenticação existe, mas o perfil não foi criado. Solicite à administração que aplique as migrações do banco e recrie o perfil."
      />
    );
  }

  if (session.profile.status !== "active") {
    return (
      <StandaloneMessage
        title="Conta inativa"
        description="Seu acesso está desativado. Fale com a coordenação ou a administração da plataforma."
      />
    );
  }

  const settings = await getSchoolSettings();
  const schoolName = settings.data?.school_name ?? "Horaria";

  return (
    <AppShell
      user={{
        fullName: session.profile.full_name,
        email: session.profile.email,
        role: session.profile.role,
      }}
      schoolName={schoolName}
    >
      {children}
    </AppShell>
  );
}
