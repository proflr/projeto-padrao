import Link from "next/link";
import { Eye, LayoutGrid, GraduationCap, Users } from "lucide-react";

import { TimetableGrid } from "@/components/schedule/timetable-grid";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ScheduleVersionDetail } from "@/lib/data/schedule";
import type { ScheduleVersionRow } from "@/lib/types/database";
import {
  SCHEDULE_MODE_LABELS,
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import { disciplineColor } from "@/lib/discipline-colors";
import { cn, WEEKDAY_LABELS, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

type View = "classes" | "teachers" | "general";

/**
 * Prévia ampla da versão na própria aba de montagem: grade por turma, por
 * professor e matriz geral da escola, sem sair da página.
 */
export function SchedulePreview({
  detail,
  versions,
  view,
  selectedClassId,
  selectedTeacherId,
  weekdays,
  periodsPerDay,
}: {
  detail: ScheduleVersionDetail;
  versions: ScheduleVersionRow[];
  view: View;
  selectedClassId?: string;
  selectedTeacherId?: string;
  weekdays: number[];
  periodsPerDay: number;
}) {
  const { version, entries, classes, disciplines, teachers, environments, planningCategories } =
    detail;

  const lessons = entries.filter((entry) => entry.kind === "lesson");
  const classesWithLessons = classes.filter((schoolClass) =>
    lessons.some((entry) => entry.class_id === schoolClass.id),
  );
  const teacherIds = [
    ...new Set(
      entries
        .map((entry) => entry.teacher_id)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const teachersWithEntries = teachers
    .filter((teacher) => teacherIds.includes(teacher.id))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));
  const disciplinesById = new Map(
    disciplines.map((discipline) => [discipline.id, discipline]),
  );

  const tabs: { key: View; label: string; href: string; icon: typeof Eye }[] = [
    {
      key: "classes",
      label: "Por turma",
      href: `/schedule?version=${version.id}&view=classes${selectedClassId ? `&class=${selectedClassId}` : ""}`,
      icon: GraduationCap,
    },
    {
      key: "teachers",
      label: "Por professor",
      href: `/schedule?version=${version.id}&view=teachers${selectedTeacherId ? `&teacher=${selectedTeacherId}` : ""}`,
      icon: Users,
    },
    {
      key: "general",
      label: "Visão geral",
      href: `/schedule?version=${version.id}&view=general`,
      icon: LayoutGrid,
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Visão da montagem</CardTitle>
          <CardDescription>
            Prévia completa da versão selecionada: turmas, professores e a
            matriz geral da escola, atualizada assim que a montagem termina.
          </CardDescription>
        </div>
        <Badge variant={SCHEDULE_STATUS_BADGE[version.status]}>
          {SCHEDULE_STATUS_LABELS[version.status]}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition",
                    view === tab.key
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  <Icon className="h-3 w-3" aria-hidden />
                  {tab.label}
                </Link>
              );
            })}
          </div>

          <form method="get" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="view" value={view} />
            <label className="text-xs font-medium text-slate-500">
              <span className="mb-1 block">Versão</span>
              <select
                name="version"
                defaultValue={version.id}
                className="h-8 max-w-56 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
              >
                {versions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {SCHEDULE_STATUS_LABELS[item.status]}
                  </option>
                ))}
                {!versions.some((item) => item.id === version.id) ? (
                  <option value={version.id}>{version.name}</option>
                ) : null}
              </select>
            </label>
            {view === "classes" ? (
              <label className="text-xs font-medium text-slate-500">
                <span className="mb-1 block">Turma</span>
                <select
                  name="class"
                  defaultValue={selectedClassId ?? ""}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                >
                  {classesWithLessons.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : view === "teachers" ? (
              <label className="text-xs font-medium text-slate-500">
                <span className="mb-1 block">Professor</span>
                <select
                  name="teacher"
                  defaultValue={selectedTeacherId ?? ""}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                >
                  {teachersWithEntries.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <button
              type="submit"
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Ver
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span>{SCHEDULE_MODE_LABELS[version.mode] ?? version.mode}</span>
          <span>·</span>
          <span>{lessons.length} aula(s)</span>
          <span>·</span>
          <span>{entries.length - lessons.length} planejamento(s)</span>
          <Link
            href={`/schedule/${version.id}`}
            className="ml-auto text-[11px] font-medium text-brand-700 hover:text-brand-800"
          >
            Abrir versão completa
          </Link>
        </div>

        {entries.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Esta versão ainda não tem aulas nem planejamentos.
          </p>
        ) : view === "general" ? (
          <div className="space-y-4">
            {weekdays.map((day) => (
              <div key={day}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {WEEKDAY_LABELS[day] ?? day}
                </p>
                <div className="overflow-x-auto rounded-lg border border-slate-100">
                  <table className="min-w-full border-separate border-spacing-0 text-left">
                    <thead>
                      <tr>
                        <th className="sticky left-0 z-10 w-10 bg-white px-2 py-1 text-[10px] font-medium text-slate-400">
                          P
                        </th>
                        {classesWithLessons.map((schoolClass) => (
                          <th
                            key={schoolClass.id}
                            className="min-w-24 border-l border-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500"
                          >
                            {schoolClass.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(
                        { length: periodsPerDay },
                        (_, index) => index + 1,
                      ).map((period) => (
                        <tr key={period} className="border-t border-slate-100">
                          <th className="sticky left-0 z-10 bg-white px-2 py-1 text-[10px] font-medium text-slate-300">
                            {period}º
                          </th>
                          {classesWithLessons.map((schoolClass) => {
                            const entry = lessons.find(
                              (item) =>
                                item.class_id === schoolClass.id &&
                                item.weekday === day &&
                                item.period === period,
                            );
                            const discipline = entry?.discipline_id
                              ? disciplinesById.get(entry.discipline_id)
                              : undefined;
                            const color = disciplineColor(
                              discipline?.color_key ?? "brand",
                            );

                            return (
                              <td
                                key={schoolClass.id}
                                className="border-l border-slate-100 px-1 py-0.5"
                              >
                                {entry ? (
                                  <span
                                    className={cn(
                                      "inline-flex max-w-full items-center truncate rounded px-1 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                                      color.chip,
                                    )}
                                  >
                                    {discipline?.short_name ??
                                      discipline?.name ??
                                      "Aula"}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-200">
                                    ·
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        ) : view === "teachers" ? (
          selectedTeacherId ? (
            <TimetableGrid
              entries={entries.filter(
                (entry) => entry.teacher_id === selectedTeacherId,
              )}
              weekdays={weekdays}
              periodsPerDay={periodsPerDay}
              view="teacher"
              classes={classes}
              disciplines={disciplines}
              teachers={teachers}
              environments={environments}
              planningCategories={planningCategories}
              title={
                teachers.find((item) => item.id === selectedTeacherId)
                  ?.full_name ?? "Professor"
              }
              subtitle="Aulas + planejamento"
            />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
              Nenhum professor com atividade nesta versão.
            </p>
          )
        ) : selectedClassId ? (
          <TimetableGrid
            entries={lessons.filter(
              (entry) => entry.class_id === selectedClassId,
            )}
            weekdays={weekdays}
            periodsPerDay={periodsPerDay}
            view="class"
            classes={classes}
            disciplines={disciplines}
            teachers={teachers}
            environments={environments}
            planningCategories={planningCategories}
            title={
              classes.find((item) => item.id === selectedClassId)?.name ??
              "Turma"
            }
            subtitle="Somente aulas"
          />
        ) : (
          <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Nenhuma turma com aula nesta versão.
          </p>
        )}

        <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-brand-400" />
            Disciplina
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-sky-400" />
            Ambiente
          </span>
          <span className="inline-flex items-center gap-1">
            {WEEKDAY_SHORT_LABELS[weekdays[0]] ?? "Seg"} a{" "}
            {WEEKDAY_SHORT_LABELS[weekdays.at(-1) ?? 5] ?? "Sex"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
