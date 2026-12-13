import type {
  ClassRow,
  DisciplineRow,
  EnvironmentRow,
  PlanningCategoryRow,
  ScheduleEntryRow,
} from "@/lib/types/database";
import { disciplineColor } from "@/lib/discipline-colors";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

/**
 * Grade estática da semana (turma ou professor). O editor interativo fica na
 * página da versão; esta visão serve à prévia da montagem e a relatórios.
 */
export function TimetableGrid({
  entries,
  weekdays,
  periodsPerDay,
  view,
  classes,
  disciplines,
  teachers,
  environments,
  planningCategories,
  title,
  subtitle,
}: {
  entries: ScheduleEntryRow[];
  weekdays: number[];
  periodsPerDay: number;
  view: "class" | "teacher";
  classes: ClassRow[];
  disciplines: DisciplineRow[];
  teachers: { id: string; full_name: string }[];
  environments: EnvironmentRow[];
  planningCategories: PlanningCategoryRow[];
  title?: string;
  subtitle?: string;
}) {
  const bySlot = new Map(
    entries.map((entry) => [`${entry.weekday}-${entry.period}`, entry]),
  );

  const disciplinesById = new Map(
    disciplines.map((item) => [item.id, item]),
  );
  const classesById = new Map(classes.map((item) => [item.id, item]));
  const teachersById = new Map(teachers.map((item) => [item.id, item]));
  const environmentsById = new Map(
    environments.map((item) => [item.id, item]),
  );
  const categoriesById = new Map(
    planningCategories.map((item) => [item.id, item]),
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      {title ? (
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold text-slate-800">
            {title}
          </p>
          {subtitle ? (
            <span className="shrink-0 text-[11px] text-slate-400">
              {subtitle}
            </span>
          ) : null}
        </div>
      ) : null}

      <table className="w-full table-fixed border-separate border-spacing-0.5 text-left">
        <thead>
          <tr>
            <th className="w-9 px-1 text-[10px] font-medium text-slate-400">
              P
            </th>
            {weekdays.map((day) => (
              <th
                key={day}
                className="px-1 text-[10px] font-medium text-slate-400"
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
                <th className="px-1 text-[10px] font-medium text-slate-300">
                  {period}º
                </th>
                {weekdays.map((day) => {
                  const entry = bySlot.get(`${day}-${period}`);

                  if (!entry) {
                    return (
                      <td key={day}>
                        <div className="h-12 rounded border border-dashed border-slate-100" />
                      </td>
                    );
                  }

                  if (entry.kind === "planning") {
                    const category = entry.planning_category_id
                      ? categoriesById.get(entry.planning_category_id)
                      : undefined;
                    const color = disciplineColor(category?.color_key ?? "slate");

                    return (
                      <td key={day}>
                        <div
                          className={cn(
                            "flex h-12 flex-col justify-center rounded border px-1 ring-1 ring-inset",
                            color.chip,
                          )}
                        >
                          <span className="truncate text-[10px] font-semibold">
                            Planej.
                          </span>
                          <span className="truncate text-[9px] opacity-80">
                            {category?.name ?? "Geral"}
                          </span>
                        </div>
                      </td>
                    );
                  }

                  const discipline = entry.discipline_id
                    ? disciplinesById.get(entry.discipline_id)
                    : undefined;
                  const teacher = entry.teacher_id
                    ? teachersById.get(entry.teacher_id)
                    : undefined;
                  const schoolClass = entry.class_id
                    ? classesById.get(entry.class_id)
                    : undefined;
                  const environment = entry.environment_id
                    ? environmentsById.get(entry.environment_id)
                    : undefined;
                  const color = disciplineColor(discipline?.color_key ?? "brand");

                  return (
                    <td key={day}>
                      <div
                        className={cn(
                          "flex h-12 flex-col justify-center rounded border px-1 ring-1 ring-inset",
                          color.chip,
                        )}
                      >
                        <span className="truncate text-[10px] font-semibold">
                          {discipline?.short_name ??
                            discipline?.name ??
                            "Disc."}
                        </span>
                        <span className="truncate text-[9px] opacity-80">
                          {view === "class"
                            ? (teacher?.full_name ?? "Sem prof.")
                            : (schoolClass?.name ?? "Sem turma")}
                        </span>
                        {environment ? (
                          <span className="truncate text-[9px] text-sky-700">
                            {environment.name}
                          </span>
                        ) : null}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
