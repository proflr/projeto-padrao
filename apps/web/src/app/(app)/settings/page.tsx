import { SettingsForm } from "@/app/(app)/settings/settings-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getSchoolSettings } from "@/lib/data/settings";
import type { SchoolSettingsRow } from "@/lib/types/database";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Configurações",
};

const FALLBACK: SchoolSettingsRow = {
  id: 1,
  school_name: "",
  timezone: "America/Sao_Paulo",
  lesson_minutes: 50,
  days_per_week: 5,
  periods_per_day: 9,
  active_weekdays: [1, 2, 3, 4, 5],
  created_at: "",
  updated_at: "",
};

export default async function SettingsPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "settings.manage")) {
    return <AccessDenied />;
  }

  const settings = await getSchoolSettings();

  return (
    <>
      <PageHeader
        title="Configurações"
        description="Parâmetros institucionais que servem de base para todos os horários."
      />

      {settings.error ? (
        <Alert tone="warning" title="Atenção">
          {settings.error} Exibindo valores padrão até que a configuração seja
          carregada.
        </Alert>
      ) : null}

      <SettingsForm settings={settings.data ?? FALLBACK} />
    </>
  );
}
