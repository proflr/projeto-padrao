import { redirect } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";

import { CreateUserForm } from "@/app/(app)/users/create-user-form";
import { UserRowActions } from "@/app/(app)/users/user-row-actions";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getProfileStats, listProfiles } from "@/lib/data/profiles";
import {
  formatDate,
  formatNumber,
  ROLE_LABELS,
  STATUS_LABELS,
} from "@/lib/utils";

export const metadata = {
  title: "Usuários e permissões",
};

export default async function UsersPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "users.view")) {
    return <AccessDenied />;
  }

  const isAdmin = session.profile.role === "admin";

  const [profiles, stats] = await Promise.all([listProfiles(), getProfileStats()]);

  return (
    <>
      <PageHeader
        title="Usuários e permissões"
        description="Contas de acesso à plataforma, papéis e situação. O vínculo de uma conta com o cadastro docente é feito em Professores."
        badge={
          profiles.data ? (
            <Badge variant="neutral">{formatNumber(profiles.data.length)} contas</Badge>
          ) : null
        }
      />

      {profiles.error ? (
        <Alert tone="danger" title="Não foi possível carregar os usuários">
          {profiles.error}
        </Alert>
      ) : null}

      <div className={isAdmin ? "grid gap-5 lg:grid-cols-3" : "space-y-5"}>
        <div className={isAdmin ? "space-y-5 lg:col-span-2" : "space-y-5"}>
          {stats.data ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs text-slate-500">Contas ativas</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {formatNumber(stats.data.active)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs text-slate-500">Administradores</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {formatNumber(stats.data.admins)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs text-slate-500">Perfis distintos</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {formatNumber(
                      new Set(profiles.data?.map((profile) => profile.role) ?? []).size,
                    )}
                  </p>
                </CardContent>
              </Card>
            </div>
          ) : null}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle>Contas de acesso</CardTitle>
                <CardDescription>
                  {isAdmin
                    ? "Altere papel e situação. Apenas administradores podem editar."
                    : "Visualização somente leitura para coordenação."}
                </CardDescription>
              </div>
              <ShieldCheck className="h-5 w-5 text-slate-300" aria-hidden />
            </CardHeader>
            <CardContent className="px-0">
              {profiles.data && profiles.data.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                        <th className="px-5 py-2 font-medium">Usuário</th>
                        <th className="px-3 py-2 font-medium">Papel</th>
                        <th className="px-3 py-2 font-medium">Situação</th>
                        <th className="px-3 py-2 font-medium">Criado em</th>
                        <th className="px-5 py-2 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profiles.data.map((profile) => (
                        <tr key={profile.id} className="align-middle">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={profile.full_name} className="h-8 w-8" />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-800">
                                  {profile.full_name}
                                  {profile.id === session.profile?.id ? (
                                    <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                                      (você)
                                    </span>
                                  ) : null}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {profile.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant="brand">{ROLE_LABELS[profile.role]}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <Badge
                              variant={profile.status === "active" ? "success" : "danger"}
                            >
                              {STATUS_LABELS[profile.status]}
                            </Badge>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                            {formatDate(profile.created_at)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {isAdmin ? (
                              <UserRowActions
                                key={`${profile.id}-${profile.role}-${profile.status}`}
                                userId={profile.id}
                                role={profile.role}
                                status={profile.status}
                                isSelf={profile.id === session.profile?.id}
                              />
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <Users className="h-7 w-7 text-slate-300" aria-hidden />
                  <p className="text-sm text-slate-500">Nenhuma conta encontrada.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {!isAdmin ? (
            <Alert tone="info">
              A coordenação pode consultar as contas, mas somente administradores
              alteram papéis e situações. O banco reforça essa regra por RLS.
            </Alert>
          ) : null}
        </div>

        {isAdmin ? (
          <div className="space-y-5">
            <CreateUserForm />

            <Card>
              <CardHeader>
                <CardTitle>Como o acesso funciona</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs leading-relaxed text-slate-500">
                <p>
                  Novos usuários são criados aqui; não há cadastro público. A
                  senha inicial deve ser trocada no primeiro acesso.
                </p>
                <p>
                  A exclusão é lógica: contas são desativadas para preservar o
                  histórico e a auditoria.
                </p>
                <p>
                  O último administrador ativo não pode ser rebaixado nem
                  desativado — regra aplicada no banco.
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}
