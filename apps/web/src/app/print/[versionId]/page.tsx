import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PrintButton } from "@/app/print/[versionId]/print-button";
import { AccessDenied } from "@/components/ui/access-denied";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getScheduleVersion } from "@/lib/data/schedule";
import { getSchoolSettings } from "@/lib/data/settings";
import { SCHEDULE_STATUS_LABELS } from "@/lib/schedule-status";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Impressão da grade",
};

export default async function PrintSchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ versionId: string }>;
  searchParams: Promise<{
    view?: string;
    class?: string;
    teacher?: string;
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

  if (!detail.data) {
    notFound();
  }

  const { version, entries, classes, disciplines, teachers, environments, planningCategories } =
    detail.data;

  if (
    !can(session.profile.role, "schedule.manage") &&
    version.status !== "approved"
  ) {
    return <AccessDenied />;
  }

  const paramsValue = await searchParams;
  const view = paramsValue.view === "teachers" ? "teachers" : "classes";
  const weekdays = settings.data?.active_weekdays ?? [1, 2, 3, 4, 5];
  const periodsPerDay = settings.data?.periods_per_day ?? 9;

  const classesById = new Map(classes.map((item) => [item.id, item]));
  const teachersById = new Map(teachers.map((item) => [item.id, item]));
  const disciplinesById = new Map(disciplines.map((item) => [item.id, item]));
  const environmentsById = new Map(environments.map((item) => [item.id, item]));
  const categoriesById = new Map(
    planningCategories.map((item) => [item.id, item]),
  );

  const classIds = [
    ...new Set(
      entries
        .filter((entry) => entry.kind === "lesson" && entry.class_id)
        .map((entry) => entry.class_id as string),
    ),
  ].sort((a, b) =>
    (classesById.get(a)?.name ?? "").localeCompare(
      classesById.get(b)?.name ?? "",
      "pt-BR",
    ),
  );

  const teacherIds = [
    ...new Set(
      entries
        .map((entry) => entry.teacher_id)
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort((a, b) =>
    (teachersById.get(a)?.full_name ?? "").localeCompare(
      teachersById.get(b)?.full_name ?? "",
      "pt-BR",
    ),
  );

  const options = view === "classes" ? classIds : teacherIds;
  const requested =
    view === "classes" ? paramsValue.class : paramsValue.teacher;
  const selectedId =
    requested && options.includes(requested) ? requested : options[0];

  const selectedEntries = entries.filter((entry) =>
    view === "classes"
      ? entry.kind === "lesson" && entry.class_id === selectedId
      : entry.teacher_id === selectedId,
  );

  const bySlot = new Map(
    selectedEntries.map((entry) => [`${entry.weekday}-${entry.period}`, entry]),
  );

  const title =
    view === "classes"
      ? (classesById.get(selectedId ?? "")?.name ?? "Turma")
      : (teachersById.get(selectedId ?? "")?.full_name ?? "Professor");

  return (
    <div className="mx-auto max-w-6xl px-5 py-6 print:max-w-none print:px-0 print:py-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/schedule/${version.id}?view=${view}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para a versão
        </Link>

        <form method="get" className="flex items-end gap-2">
          <input type="hidden" name="view" value={view} />
          <label className="text-xs font-medium text-slate-500">
            <span className="mb-1 block">Grade</span>
            <select
              name={view === "classes" ? "class" : "teacher"}
              defaultValue={selectedId ?? ""}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
            >
              {options.map((id) => (
                <option key={id} value={id}>
                  {view === "classes"
                    ? (classesById.get(id)?.name ?? id)
                    : (teachersById.get(id)?.full_name ?? id)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Ver
          </button>
          <PrintButton />
        </form>
      </div>

      <header className="mb-4 border-b border-slate-300 pb-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {settings.data?.school_name ?? "Horaria"}
            </p>
            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          </div>
          <div className="text-right text-[11px] text-slate-500">
            <p>{version.name}</p>
            <p>
              {SCHEDULE_STATUS_LABELS[version.status]} ·{" "}
              {new Date().toLocaleDateString("pt-BR")}
            </p>
          </div>
        </div>
      </header>

      {options.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
          Nenhuma atividade nesta versão para imprimir.
        </p>
      ) : (
        <table className="w-full table-fixed border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-16 border border-slate-300 bg-slate-100 px-2 py-1 text-left font-semibold text-slate-600">
                Período
              </th>
              {weekdays.map((day) => (
                <th
                  key={day}
                  className="border border-slate-300 bg-slate-100 px-2 py-1 font-semibold text-slate-600"
                >
                  {WEEKDAY_SHORT_LABELS[day] ?? day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: periodsPerDay }, (_, index) => index + 1).map(
              (period) => (
                <tr key={period}>
                  <th className="border border-slate-300 bg-slate-50 px-2 py-1 text-left font-medium text-slate-500">
                    {period}º
                  </th>
                  {weekdays.map((day) => {
                    const entry = bySlot.get(`${day}-${period}`);
                    const discipline = entry?.discipline_id
                      ? disciplinesById.get(entry.discipline_id)
                      : undefined;
                    const teacher = entry?.teacher_id
                      ? teachersById.get(entry.teacher_id)
                      : undefined;
                    const schoolClass = entry?.class_id
                      ? classesById.get(entry.class_id)
                      : undefined;
                    const environment = entry?.environment_id
                      ? environmentsById.get(entry.environment_id)
                      : undefined;
                    const category = entry?.planning_category_id
                      ? categoriesById.get(entry.planning_category_id)
                      : undefined;

                    return (
                      <td
                        key={day}
                        className={cn(
                          "h-14 border border-slate-300 p-1 align-top",
                          entry ? "bg-white" : "bg-slate-50/50",
                        )}
                      >
                        {entry ? (
                          <>
                            <p className="font-semibold leading-tight text-slate-800">
                              {entry.kind === "planning"
                                ? "Planejamento"
                                : (discipline?.short_name ??
                                  discipline?.name ??
                                  "Disciplina")}
                            </p>
                            <p className="leading-tight text-slate-500">
                              {entry.kind === "planning"
                                ? (category?.name ?? "Geral")
                                : view === "classes"
                                  ? (teacher?.full_name ?? "Sem professor")
                                  : (schoolClass?.name ?? "Sem turma")}
                            </p>
                            {environment ? (
                              <p className="leading-tight text-sky-600">
                                {environment.name}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-300">
                            livre
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}

      <footer className="mt-4 flex items-center justify-between text-[10px] text-slate-400">
        <span>
          Períodos de {settings.data?.lesson_minutes ?? 50} minutos. Planejamento
          aparece somente na grade do professor.
        </span>
        <span>
          Horaria · {version.name}
        </span>
      </footer>
    </div>
  );
}
