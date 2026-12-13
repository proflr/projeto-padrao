import ExcelJS from "exceljs";

import type { ScheduleVersionDetail } from "@/lib/data/schedule";
import { SCHEDULE_MODE_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/schedule-status";
import type {
  ScheduleEntryRow,
  SchoolSettingsRow,
} from "@/lib/types/database";
import { formatDateTime, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export type ExportScope =
  | { kind: "all" }
  | { kind: "class"; id: string }
  | { kind: "teacher"; id: string };

export interface TeacherLoad {
  teaching: number;
  planning: number;
}

function scopeEntries(
  detail: ScheduleVersionDetail,
  scope: ExportScope,
): ScheduleEntryRow[] {
  if (scope.kind === "class") {
    return detail.entries.filter(
      (entry) => entry.kind === "lesson" && entry.class_id === scope.id,
    );
  }

  if (scope.kind === "teacher") {
    return detail.entries.filter((entry) => entry.teacher_id === scope.id);
  }

  return detail.entries;
}

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF334155" },
  };
  row.alignment = { vertical: "middle", horizontal: "center" };
}

function describeCell(
  detail: ScheduleVersionDetail,
  entry: ScheduleEntryRow,
  view: "class" | "teacher",
): string {
  const discipline = entry.discipline_id
    ? detail.disciplines.find((item) => item.id === entry.discipline_id)
    : undefined;
  const teacher = entry.teacher_id
    ? detail.teachers.find((item) => item.id === entry.teacher_id)
    : undefined;
  const schoolClass = entry.class_id
    ? detail.classes.find((item) => item.id === entry.class_id)
    : undefined;
  const environment = entry.environment_id
    ? detail.environments.find((item) => item.id === entry.environment_id)
    : undefined;
  const category = entry.planning_category_id
    ? detail.planningCategories.find(
        (item) => item.id === entry.planning_category_id,
      )
    : undefined;

  if (entry.kind === "planning") {
    return `Planejamento\n${category?.name ?? "Geral"}`;
  }

  const lines = [
    discipline?.short_name ?? discipline?.name ?? "Disciplina",
    view === "class"
      ? (teacher?.full_name ?? "Sem professor")
      : (schoolClass?.name ?? "Sem turma"),
  ];

  if (environment) {
    lines.push(environment.name);
  }

  return lines.join("\n");
}

function addGridSheet({
  workbook,
  name,
  title,
  detail,
  settings,
  entries,
  view,
}: {
  workbook: ExcelJS.Workbook;
  name: string;
  title: string;
  detail: ScheduleVersionDetail;
  settings: SchoolSettingsRow | null;
  entries: ScheduleEntryRow[];
  view: "class" | "teacher";
}) {
  const sheet = workbook.addWorksheet(name.slice(0, 31));
  const weekdays = settings?.active_weekdays ?? [1, 2, 3, 4, 5];
  const periods = settings?.periods_per_day ?? 9;

  sheet.columns = [
    { width: 10 },
    ...weekdays.map(() => ({ width: 26 })),
  ];

  const groups = new Map<string, ScheduleEntryRow[]>();
  for (const entry of entries) {
    const key = view === "class" ? entry.class_id : entry.teacher_id;
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }

  const orderedKeys = [...groups.keys()].sort((a, b) => {
    if (view === "class") {
      const nameA = detail.classes.find((item) => item.id === a)?.name ?? "";
      const nameB = detail.classes.find((item) => item.id === b)?.name ?? "";
      return nameA.localeCompare(nameB, "pt-BR");
    }

    const nameA = detail.teachers.find((item) => item.id === a)?.full_name ?? "";
    const nameB = detail.teachers.find((item) => item.id === b)?.full_name ?? "";
    return nameA.localeCompare(nameB, "pt-BR");
  });

  if (orderedKeys.length === 0) {
    const row = sheet.addRow([`${title}: nenhuma atividade nesta versão.`]);
    row.font = { italic: true, color: { argb: "FF64748B" } };
    return;
  }

  for (const key of orderedKeys) {
    const list = groups.get(key) ?? [];
    const label =
      view === "class"
        ? (detail.classes.find((item) => item.id === key)?.name ?? "Turma")
        : (detail.teachers.find((item) => item.id === key)?.full_name ??
          "Professor");

    const titleRow = sheet.addRow([label]);
    titleRow.font = { bold: true, size: 12 };
    sheet.mergeCells(titleRow.number, 1, titleRow.number, 1 + weekdays.length);

    styleHeader(
      sheet.addRow([
        "Período",
        ...weekdays.map((day) => WEEKDAY_SHORT_LABELS[day] ?? String(day)),
      ]),
    );

    const bySlot = new Map(
      list.map((entry) => [`${entry.weekday}-${entry.period}`, entry]),
    );

    for (let period = 1; period <= periods; period += 1) {
      const row = sheet.addRow([period]);
      row.alignment = { vertical: "middle" };
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };

      weekdays.forEach((day, index) => {
        const entry = bySlot.get(`${day}-${period}`);
        const cell = row.getCell(index + 2);
        cell.value = entry ? describeCell(detail, entry, view) : "";
        cell.alignment = { wrapText: true, vertical: "middle" };
        if (entry) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF1F5F9" },
          };
        }
      });
    }

    sheet.addRow([]);
  }
}

function addWorkloadSheet({
  workbook,
  detail,
  loads,
}: {
  workbook: ExcelJS.Workbook;
  detail: ScheduleVersionDetail;
  loads: Map<string, TeacherLoad>;
}) {
  const sheet = workbook.addWorksheet("Carga horária");
  sheet.columns = [
    { header: "Professor", key: "teacher", width: 30 },
    { header: "Regência cadastrada", key: "teaching", width: 20 },
    { header: "Planejamento cadastrado", key: "planning", width: 22 },
    { header: "Aulas na versão", key: "lessons", width: 16 },
    { header: "Planejamentos na versão", key: "planned", width: 22 },
    { header: "Saldo de regência", key: "balance", width: 16 },
  ];
  styleHeader(sheet.getRow(1));

  for (const teacher of detail.teachers) {
    const load = loads.get(teacher.id);
    const lessons = detail.entries.filter(
      (entry) => entry.kind === "lesson" && entry.teacher_id === teacher.id,
    ).length;
    const planned = detail.entries.filter(
      (entry) => entry.kind === "planning" && entry.teacher_id === teacher.id,
    ).length;

    sheet.addRow({
      teacher: teacher.full_name,
      teaching: load?.teaching ?? "—",
      planning: load?.planning ?? "—",
      lessons,
      planned,
      balance: load ? load.teaching - lessons : "—",
    });
  }
}

function addPlanningSheet({
  workbook,
  detail,
}: {
  workbook: ExcelJS.Workbook;
  detail: ScheduleVersionDetail;
}) {
  const sheet = workbook.addWorksheet("Planejamento docente");
  sheet.columns = [
    { header: "Professor", key: "teacher", width: 30 },
    { header: "Dia", key: "day", width: 10 },
    { header: "Período", key: "period", width: 10 },
    { header: "Categoria", key: "category", width: 28 },
  ];
  styleHeader(sheet.getRow(1));

  for (const entry of detail.entries.filter((item) => item.kind === "planning")) {
    sheet.addRow({
      teacher:
        detail.teachers.find((item) => item.id === entry.teacher_id)?.full_name ??
        "Professor",
      day: WEEKDAY_SHORT_LABELS[entry.weekday] ?? entry.weekday,
      period: entry.period,
      category: entry.planning_category_id
        ? (detail.planningCategories.find(
            (item) => item.id === entry.planning_category_id,
          )?.name ?? "Planejamento")
        : "Planejamento",
    });
  }
}

function addSummarySheet({
  workbook,
  detail,
}: {
  workbook: ExcelJS.Workbook;
  detail: ScheduleVersionDetail;
}) {
  const sheet = workbook.addWorksheet("Resumo geral");
  sheet.columns = [
    { key: "label", width: 30 },
    { key: "value", width: 60 },
  ];

  const title = sheet.addRow(["Horaria — Resumo da versão"]);
  title.font = { bold: true, size: 14 };
  sheet.addRow([]);

  const rows: [string, string | number][] = [
    ["Versão", detail.version.name],
    ["Situação", SCHEDULE_STATUS_LABELS[detail.version.status]],
    ["Modalidade", SCHEDULE_MODE_LABELS[detail.version.mode] ?? detail.version.mode],
    ["Motor", detail.version.engine_status ?? "Manual"],
    ["Criada em", formatDateTime(detail.version.created_at)],
    [
      "Aprovada em",
      detail.version.approved_at
        ? formatDateTime(detail.version.approved_at)
        : "—",
    ],
    ["Aulas", detail.entries.filter((entry) => entry.kind === "lesson").length],
    [
      "Planejamentos",
      detail.entries.filter((entry) => entry.kind === "planning").length,
    ],
    ["Turmas com aulas", new Set(
      detail.entries
        .filter((entry) => entry.kind === "lesson" && entry.class_id)
        .map((entry) => entry.class_id),
    ).size],
    ["Professores com atividades", new Set(
      detail.entries
        .map((entry) => entry.teacher_id)
        .filter((value): value is string => Boolean(value)),
    ).size],
  ];

  if (
    detail.version.stats &&
    typeof detail.version.stats === "object" &&
    !Array.isArray(detail.version.stats)
  ) {
    for (const [key, value] of Object.entries(detail.version.stats)) {
      rows.push([`Motor: ${key}`, String(value)]);
    }
  }

  for (const [label, value] of rows) {
    const row = sheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
  }

  sheet.addRow([]);
  const note = sheet.addRow([
    "Períodos de 50 minutos. Planejamento não aparece na grade da turma.",
  ]);
  note.font = { italic: true, color: { argb: "FF64748B" } };
}

/**
 * Gera o arquivo XLSX real da versão, com abas separadas para turmas,
 * professores, carga horária, planejamento e resumo.
 */
export async function buildScheduleWorkbook({
  detail,
  settings,
  scope,
  loads,
}: {
  detail: ScheduleVersionDetail;
  settings: SchoolSettingsRow | null;
  scope: ExportScope;
  loads: Map<string, TeacherLoad>;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Horaria";
  workbook.created = new Date();

  const entries = scopeEntries(detail, scope);

  if (scope.kind !== "teacher") {
    addGridSheet({
      workbook,
      name: scope.kind === "class" ? "Horário da turma" : "Horários das turmas",
      title: "Horários das turmas",
      detail,
      settings,
      entries: entries.filter((entry) => entry.kind === "lesson"),
      view: "class",
    });
  }

  if (scope.kind !== "class") {
    addGridSheet({
      workbook,
      name:
        scope.kind === "teacher"
          ? "Horário do professor"
          : "Horários dos professores",
      title: "Horários dos professores",
      detail,
      settings,
      entries,
      view: "teacher",
    });

    addWorkloadSheet({ workbook, detail, loads });
    addPlanningSheet({ workbook, detail });
  }

  addSummarySheet({ workbook, detail });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Modelo de importação com as abas e colunas esperadas. */
export async function buildImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Horaria";

  const sheets: { name: string; headers: string[]; example: (string | number)[] }[] = [
    {
      name: "Disciplinas",
      headers: [
        "sigla",
        "nome",
        "cor",
        "periodos_referencia",
        "exige_ambiente",
        "aulas_consecutivas",
      ],
      example: ["MAT", "Matemática", "brand", 5, "NAO", "SIM"],
    },
    {
      name: "Professores",
      headers: [
        "nome",
        "matricula",
        "email",
        "telefone",
        "horas_contratuais",
        "regencia_periodos",
        "planejamento_periodos",
        "disciplinas",
      ],
      example: [
        "Maria de Souza",
        "FUNC-1",
        "maria@escola.com",
        "",
        40,
        20,
        10,
        "MAT;POR",
      ],
    },
    {
      name: "Turmas",
      headers: [
        "nome",
        "serie",
        "turno",
        "alunos",
        "dias_letivos",
        "periodos_por_dia",
      ],
      example: ["1º Ano A", "1º Ano", "manha", 30, 5, 9],
    },
    {
      name: "Grade das turmas",
      headers: ["turma", "disciplina", "periodos", "professor"],
      example: ["1º Ano A", "MAT", 5, "Maria de Souza"],
    },
    {
      name: "Ambientes",
      headers: [
        "nome",
        "descricao",
        "capacidade",
        "disciplinas",
        "professores",
        "turmas",
      ],
      example: [
        "Laboratório de Informática",
        "Laboratório com 40 computadores",
        40,
        "MAT",
        "Maria de Souza",
        "1º Ano A",
      ],
    },
  ];

  for (const item of sheets) {
    const sheet = workbook.addWorksheet(item.name);
    sheet.addRow(item.headers);
    sheet.addRow(item.example);
    styleHeader(sheet.getRow(1));
    sheet.columns.forEach((column, index) => {
      column.width = Math.max(14, item.headers[index]?.length + 4);
    });
    sheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } };
  }

  const instructions = workbook.addWorksheet("Instruções");
  instructions.columns = [{ width: 110 }];
  for (const line of [
    "Modelo de importação do Horaria",
    "",
    "• Preencha as abas a partir da linha 2. A linha de exemplo pode ser apagada.",
    "• Use ; para separar mais de uma disciplina, professor ou turma.",
    "• turno: manha, tarde, noite ou integral.",
    "• exige_ambiente / aulas_consecutivas: SIM ou NAO.",
    "• A grade de cada turma precisa somar exatamente dias_letivos × periodos_por_dia.",
    "• Registros existentes são atualizados pelo nome/sigla/matrícula e o impacto aparece antes de confirmar.",
    "• Nada é gravado enquanto você não confirmar a importação.",
  ]) {
    instructions.addRow([line]);
  }
  instructions.getRow(1).font = { bold: true, size: 14 };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
