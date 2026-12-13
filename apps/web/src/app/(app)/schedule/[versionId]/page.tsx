import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  Info,
  Printer,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import { ApproveButton } from "@/app/(app)/schedule/[versionId]/approve-button";
import { DiscardButton } from "@/app/(app)/schedule/[versionId]/discard-button";
import { EntryEditor } from "@/app/(app)/schedule/[versionId]/entry-editor";
import { SimulateButton } from "@/app/(app)/schedule/[versionId]/simulate-button";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getScheduleVersion } from "@/lib/data/schedule";
import { getSchoolSettings } from "@/lib/data/settings";
import { disciplineColor } from "@/lib/discipline-colors";
import { diffEntries, entryKey, type EntryIdentity } from "@/lib/schedule/diff";
import {
  ENGINE_STATUS_LABELS,
  SCHEDULE_MODE_LABELS,
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import type {
  DisciplineRow,
  Json,
  ScheduleEntryRow,
} from "@/lib/types/database";
import {
  cn,
  formatDateTime,
  formatNumber,
  WEEKDAY_SHORT_LABELS,
} from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Versão de horário",
};

function statNumber(stats: Json, key: string): number {
  if (stats && typeof stats === "object" && !Array.isArray(stats)) {
    const value = (stats as Record<string, Json>)[key];
    return typeof value === "number" ? value : 0;
  }

  return 0;
}

function statPair(preferences: Json): { met: number; total: number } {
  if (preferences && typeof preferences === "object" && !Array.isArray(preferences)) {
    const record = preferences as Record<string, Json>;
    return {
      met: typeof record.met === "number" ? record.met : 0,
      total: typeof record.total === "number" ? record.total : 0,
    };
  }

  return { met: 0, total: 0 };
}

function disciplineChip(discipline: DisciplineRow | undefined) {
  const color = disciplineColor(discipline?.color_key ?? "brand");
  return cn(
    "inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
    color.chip,
  );
}

function EntryCell({
  entry,
  versionId,
  weekdays,
  periodsPerDay,
  editable,
  children,
}: {
  entry: ScheduleEntryRow;
  versionId: string;
  weekdays: number[];
  periodsPerDay: number;
  editable: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[52px] rounded-md border border-slate-100 bg-white p-1.5">
      {children}
      {editable ? (
        <EntryEditor
          key={`${entry.id}-${entry.weekday}-${entry.period}`}
          entryId={entry.id}
          versionId={versionId}
          weekday={entry.weekday}
          period={entry.period}
          weekdays={weekdays}
          periodsPerDay={periodsPerDay}
        />
      ) : null}
    </div>
  );
}

export default async function ScheduleVersionPage({
  params,
  searchParams,
}: {
  params: Promise<{ versionId: string }>;
  searchParams: Promise<{
    view?: string;
    class?: string;
    teacher?: string;
    created?: string;
    simulation?: string;
  }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "schedule.view")) {
    return <AccessDenied />;
  }

  const { versionId } = await params;

  if (!UUID_PATTERN.test(versionId)) {
    notFound();
  }

  const [detail, settings] = await Promise.all([
    getScheduleVersion(versionId),
    getSchoolSettings(),
  ]);

  if (detail.error) {
    return (
      <>
        <Link
          href="/schedule"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para montagem
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a versão">
          {detail.error}
        </Alert>
      </>
    );
  }

  if (!detail.data) {
    notFound();
  }

  const { version, entries, classes, disciplines, teachers, environments, planningCategories } =
    detail.data;

  // Gestão e demais consultas só veem a versão aprovada; rascunhos são da equipe.
  if (
    !can(session.profile.role, "schedule.manage") &&
    version.status !== "approved"
  ) {
    return <AccessDenied />;
  }

  const {
    view,
    created,
    simulation,
    class: classParam,
    teacher: teacherParam,
  } = await searchParams;
  const currentView = view === "teachers" ? "teachers" : "classes";
  const editable =
    version.status === "draft" && can(session.profile.role, "schedule.manage");

  const weekdays = settings.data?.active_weekdays ?? [1, 2, 3, 4, 5];
  const periodsPerDay = settings.data?.periods_per_day ?? 9;

  const classesById = new Map(classes.map((item) => [item.id, item]));
  const teachersById = new Map(teachers.map((item) => [item.id, item]));
  const disciplinesById = new Map(disciplines.map((item) => [item.id, item]));
  const environmentsById = new Map(environments.map((item) => [item.id, item]));
  const categoriesById = new Map(
    planningCategories.map((item) => [item.id, item]),
  );

  const lessons = entries.filter((entry) => entry.kind === "lesson");
  const planning = entries.filter((entry) => entry.kind === "planning");

  const classIdsWithEntries = [...new Set(lessons.map((entry) => entry.class_id))]
    .filter((value): value is string => Boolean(value))
    .sort((a, b) =>
      (classesById.get(a)?.name ?? "").localeCompare(
        classesById.get(b)?.name ?? "",
        "pt-BR",
      ),
    );
  const teacherIdsWithEntries = [
    ...new Set(entries.map((entry) => entry.teacher_id)),
  ]
    .filter((value): value is string => Boolean(value))
    .sort((a, b) =>
      (teachersById.get(a)?.full_name ?? "").localeCompare(
        teachersById.get(b)?.full_name ?? "",
        "pt-BR",
      ),
    );

  const selectedClassId =
    classParam && classIdsWithEntries.includes(classParam)
      ? classParam
      : classIdsWithEntries[0];

  const selectedTeacherId =
    teacherParam && teacherIdsWithEntries.includes(teacherParam)
      ? teacherParam
      : teacherIdsWithEntries[0];

  const preferences = statPair(version.preferences);
  const diagnostics = Array.isArray(version.diagnostics)
    ? version.diagnostics.filter(
        (item): item is string => typeof item === "string",
      )
    : [];

  const baseDetail = version.base_version_id
    ? await getScheduleVersion(version.base_version_id)
    : null;
  const baseVersion = baseDetail?.data?.version ?? null;
  const diff = baseDetail?.data
    ? diffEntries(baseDetail.data.entries, entries)
    : null;

  const describeEntry = (entry: EntryIdentity): string => {
    const slot = `${WEEKDAY_SHORT_LABELS[entry.weekday] ?? entry.weekday} ${entry.period}º`;

    if (entry.kind === "planning") {
      const category = entry.planning_category_id
        ? categoriesById.get(entry.planning_category_id)
        : undefined;
      const teacher = entry.teacher_id
        ? teachersById.get(entry.teacher_id)
        : undefined;
      return `${slot} · ${category?.name ?? "Planejamento"} · ${teacher?.full_name ?? "Professor"}`;
    }

    const schoolClass = entry.class_id
      ? classesById.get(entry.class_id)
      : undefined;
    const discipline = entry.discipline_id
      ? disciplinesById.get(entry.discipline_id)
      : undefined;
    const teacher = entry.teacher_id
      ? teachersById.get(entry.teacher_id)
      : undefined;

    return `${slot} · ${schoolClass?.name ?? "Turma"} · ${discipline?.short_name ?? discipline?.name ?? "Disciplina"}${teacher ? ` · ${teacher.full_name}` : ""}`;
  };

  const classEntries = lessons.filter(
    (entry) => entry.class_id === selectedClassId,
  );
  const teacherEntries = entries.filter(
    (entry) => entry.teacher_id === selectedTeacherId,
  );

  const bySlot = (items: ScheduleEntryRow[]) =>
    new Map(items.map((item) => [`${item.weekday}-${item.period}`, item]));

  const classSlots = bySlot(classEntries);
  const teacherSlots = bySlot(teacherEntries);

  const renderCell = (entry: ScheduleEntryRow | undefined) => {
    if (!entry) {
      return <div className="min-h-[52px] rounded-md border border-dashed border-slate-100" />;
    }

    if (entry.kind === "planning") {
      const category = entry.planning_category_id
        ? categoriesById.get(entry.planning_category_id)
        : undefined;

      return (
        <EntryCell
          entry={entry}
          versionId={version.id}
          weekdays={weekdays}
          periodsPerDay={periodsPerDay}
          editable={editable}
        >
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
              disciplineColor(category?.color_key ?? "slate").chip,
            )}
          >
            <ClipboardList className="h-2.5 w-2.5 shrink-0" aria-hidden />
            <span className="truncate">{category?.name ?? "Planejamento"}</span>
          </span>
          <p className="mt-1 truncate text-[10px] text-slate-400">Sem turma</p>
        </EntryCell>
      );
    }

    const discipline = entry.discipline_id
      ? disciplinesById.get(entry.discipline_id)
      : undefined;
    const teacher = entry.teacher_id
      ? teachersById.get(entry.teacher_id)
      : undefined;
    const environment = entry.environment_id
      ? environmentsById.get(entry.environment_id)
      : undefined;
    const schoolClass = entry.class_id
      ? classesById.get(entry.class_id)
      : undefined;

    return (
      <EntryCell
        entry={entry}
        versionId={version.id}
        weekdays={weekdays}
        periodsPerDay={periodsPerDay}
        editable={editable}
      >
        <span className={disciplineChip(discipline)}>
          <span className="truncate">
            {discipline?.short_name ?? discipline?.name ?? "Disciplina"}
          </span>
        </span>
        <p className="mt-1 truncate text-[10px] font-medium text-slate-600">
          {currentView === "classes"
            ? (teacher?.full_name ?? "Sem professor")
            : (schoolClass?.name ?? "Sem turma")}
        </p>
        {environment ? (
          <p className="truncate text-[10px] text-sky-600">{environment.name}</p>
        ) : null}
      </EntryCell>
    );
  };

  return (
    <>
      <Link
        href="/schedule"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para montagem
      </Link>

      <PageHeader
        title={version.name}
        description={`${SCHEDULE_MODE_LABELS[version.mode] ?? version.mode} · criada em ${formatDateTime(version.created_at)}${
          version.approved_at
            ? ` · aprovada em ${formatDateTime(version.approved_at)}`
            : ""
        }`}
        badge={
          <>
            <Badge variant={SCHEDULE_STATUS_BADGE[version.status]}>
              {SCHEDULE_STATUS_LABELS[version.status]}
            </Badge>
            {version.engine_status ? (
              <Badge variant="neutral">
                Motor:{" "}
                {ENGINE_STATUS_LABELS[version.engine_status] ??
                  version.engine_status}
              </Badge>
            ) : null}
          </>
        }
      />

      {created === "1" ? (
        <Alert tone="success" title="Montagem concluída">
          Esta é uma versão em rascunho. Confira as grades e aprove quando
          estiver de acordo.
        </Alert>
      ) : null}

      {simulation === "1" ? (
        <Alert tone="info" title="Simulação criada">
          Edite a proposta à vontade. A versão de origem só é substituída quando
          você aprovar esta simulação.
        </Alert>
      ) : null}

      {diagnostics.length > 0 ? (
        <Alert tone="warning" title="Observações do motor">
          <ul className="list-disc space-y-1 pl-4 text-xs">
            {diagnostics.map((diagnostic) => (
              <li key={diagnostic}>{diagnostic}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-4">
        <div className="space-y-5 lg:col-span-3">
          {diff ? (
            <Card>
              <CardHeader>
                <CardTitle>Comparação com a origem</CardTitle>
                <CardDescription>
                  Simulação a partir de{" "}
                  {baseVersion?.name ?? "versão de origem"}. Nada é aplicado até
                  a aprovação.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success">
                    {diff.added.length} nova(s)
                  </Badge>
                  <Badge variant="danger">
                    {diff.removed.length} removida(s)
                  </Badge>
                  <Badge variant="neutral">
                    {diff.unchanged} mantida(s)
                  </Badge>
                </div>

                {diff.added.length === 0 && diff.removed.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Nenhuma alteração em relação à versão de origem.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-600">
                        Entram
                      </p>
                      {diff.added.length > 0 ? (
                        <ul className="max-h-56 space-y-1 overflow-y-auto text-xs text-slate-600">
                          {diff.added.map((entry) => (
                            <li
                              key={entryKey(entry)}
                              className="rounded-md border border-emerald-100 bg-emerald-50/50 px-2 py-1"
                            >
                              {describeEntry(entry)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-400">Nenhuma.</p>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-600">
                        Saem
                      </p>
                      {diff.removed.length > 0 ? (
                        <ul className="max-h-56 space-y-1 overflow-y-auto text-xs text-slate-600">
                          {diff.removed.map((entry) => (
                            <li
                              key={entryKey(entry)}
                              className="rounded-md border border-rose-100 bg-rose-50/50 px-2 py-1"
                            >
                              {describeEntry(entry)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-400">Nenhuma.</p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Grade da versão</CardTitle>
                <CardDescription>
                  {currentView === "classes"
                    ? "Visão da turma: somente aulas. Planejamento nunca aparece aqui."
                    : "Visão do professor: aulas e planejamentos, com os períodos livres."}
                </CardDescription>
              </div>
              <div className="flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <Link
                  href={`/schedule/${version.id}?view=classes${
                    selectedClassId ? `&class=${selectedClassId}` : ""
                  }`}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition",
                    currentView === "classes"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  Por turma
                </Link>
                <Link
                  href={`/schedule/${version.id}?view=teachers${
                    selectedTeacherId ? `&teacher=${selectedTeacherId}` : ""
                  }`}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition",
                    currentView === "teachers"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  Por professor
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form method="get" className="flex items-end gap-2">
                <input type="hidden" name="view" value={currentView} />
                {currentView === "classes" ? (
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <label
                      htmlFor="class"
                      className="text-xs font-medium text-slate-500"
                    >
                      Turma
                    </label>
                    <select
                      id="class"
                      name="class"
                      defaultValue={selectedClassId ?? ""}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                    >
                      {classIdsWithEntries.map((id) => (
                        <option key={id} value={id}>
                          {classesById.get(id)?.name ?? id}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <label
                      htmlFor="teacher"
                      className="text-xs font-medium text-slate-500"
                    >
                      Professor
                    </label>
                    <select
                      id="teacher"
                      name="teacher"
                      defaultValue={selectedTeacherId ?? ""}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                    >
                      {teacherIdsWithEntries.map((id) => (
                        <option key={id} value={id}>
                          {teachersById.get(id)?.full_name ?? id}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  type="submit"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Ver
                </button>
              </form>

              {currentView === "classes" && !selectedClassId ? (
                <Alert tone="warning" title="Nenhuma aula nesta versão">
                  A versão não tem aulas de turma para exibir.
                </Alert>
              ) : null}

              {currentView === "teachers" && !selectedTeacherId ? (
                <Alert tone="warning" title="Nenhuma atividade docente">
                  A versão não tem aulas ou planejamentos de professor.
                </Alert>
              ) : null}

              {(currentView === "classes" && selectedClassId) ||
              (currentView === "teachers" && selectedTeacherId) ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-1 text-left">
                    <thead>
                      <tr>
                        <th className="w-14 px-1 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                          Período
                        </th>
                        {weekdays.map((weekday) => (
                          <th
                            key={weekday}
                            className="px-1 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-400"
                          >
                            {WEEKDAY_SHORT_LABELS[weekday] ?? weekday}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(
                        { length: periodsPerDay },
                        (_, index) => index + 1,
                      ).map((period) => (
                        <tr key={period}>
                          <th className="px-1 text-[11px] font-medium text-slate-400">
                            {period}º
                          </th>
                          {weekdays.map((weekday) => (
                            <td key={weekday} className="align-top">
                              {renderCell(
                                (currentView === "classes"
                                  ? classSlots
                                  : teacherSlots
                                ).get(`${weekday}-${period}`),
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {editable ? (
                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden
                  />
                  Em rascunho, cada célula permite mover ou remover a atividade.
                  O banco valida turma, professor, ambiente e disponibilidade no
                  mesmo período.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Resultado</CardTitle>
              <CardDescription>
                Períodos de 50 minutos, sem arredondamento.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Aulas geradas</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatNumber(statNumber(version.stats, "lessons_assigned"))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Aulas exigidas</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(statNumber(version.stats, "lessons_required"))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Preenchimento</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {statNumber(version.stats, "fill_percentage")}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Planejamentos</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(statNumber(version.stats, "planning_assigned"))}
                  {" / "}
                  {formatNumber(statNumber(version.stats, "planning_required"))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Preferências</span>
                <span className="tabular-nums text-slate-700">
                  {preferences.met} / {preferences.total}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Aprovar torna esta a grade oficial e substitui a anterior.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {version.status === "draft" && editable ? (
                <ApproveButton
                  versionId={version.id}
                  disabled={entries.length === 0}
                />
              ) : version.status === "approved" ? (
                <Alert tone="success" title="Versão aprovada">
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden
                    />
                    Em vigor
                    {version.approved_at
                      ? ` desde ${formatDateTime(version.approved_at)}`
                      : ""}
                    .
                  </span>
                </Alert>
              ) : (
                <Alert tone="info" title="Somente leitura">
                  Esta versão não é um rascunho e não pode ser alterada.
                </Alert>
              )}

              {version.status === "draft" && !editable ? (
                <p className="text-xs text-slate-500">
                  Você pode consultar, mas apenas a coordenação aprova.
                </p>
              ) : null}

              {version.status === "approved" && editable ? (
                <SimulateButton versionId={version.id} />
              ) : null}

              {version.status === "draft" && editable ? (
                <DiscardButton versionId={version.id} />
              ) : null}

              <Link
                href={`/conflicts?version=${version.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                Ver conflitos desta versão
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Composição</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Aulas</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(lessons.length)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Planejamentos</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(planning.length)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Turmas envolvidas</span>
                <span className="tabular-nums text-slate-700">
                  {classIdsWithEntries.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Professores envolvidos</span>
                <span className="tabular-nums text-slate-700">
                  {teacherIdsWithEntries.length}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Exportar e imprimir</CardTitle>
              <CardDescription>
                Arquivos reais com os dados desta versão.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <a
                href={`/api/export?format=xlsx&version=${version.id}&scope=all`}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                Excel completo (.xlsx)
              </a>
              <a
                href={`/api/export?format=pdf&version=${version.id}&scope=all`}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                PDF completo (.pdf)
              </a>
              <a
                href={`/print/${version.id}?view=${currentView}${
                  currentView === "classes"
                    ? selectedClassId
                      ? `&class=${selectedClassId}`
                      : ""
                    : selectedTeacherId
                      ? `&teacher=${selectedTeacherId}`
                      : ""
                }`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <Printer className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                Visualizar e imprimir
              </a>
            </CardContent>
          </Card>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            {diagnostics.length > 0 ? (
              <TriangleAlert
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden
              />
            ) : (
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            )}
            {diagnostics.length > 0
              ? "O motor relatou observações nesta montagem. Revise antes de aprovar."
              : "O motor não relatou pendências nesta versão."}
          </p>
        </div>
      </div>
    </>
  );
}
