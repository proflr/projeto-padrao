import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import type { ScheduleVersionDetail } from "@/lib/data/schedule";
import { buildSchedulePdf } from "@/lib/exports/schedule-pdf";
import {
  buildImportTemplate,
  buildScheduleWorkbook,
} from "@/lib/exports/schedule-workbook";
import type {
  DisciplineRow,
  PlanningCategoryRow,
  ScheduleEntryRow,
  ScheduleVersionRow,
  SchoolSettingsRow,
} from "@/lib/types/database";

const version = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3400",
  name: "Montagem de teste",
  status: "approved",
  mode: "complete",
  engine_status: "optimal",
  stats: { lessons_assigned: 2, lessons_required: 2, fill_percentage: 100 },
  diagnostics: [],
  preferences: { met: 1, total: 2 },
  created_by: null,
  approved_by: null,
  approved_at: null,
  base_version_id: null,
  created_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T10:00:00Z",
} as ScheduleVersionRow;

const entry = (overrides: Partial<ScheduleEntryRow>): ScheduleEntryRow => ({
  id: "e1",
  version_id: version.id,
  kind: "lesson",
  class_id: "c1",
  discipline_id: "d1",
  teacher_id: "t1",
  environment_id: null,
  planning_category_id: null,
  weekday: 1,
  period: 1,
  locked: false,
  created_at: "",
  ...overrides,
});

const detail = {
  version,
  entries: [
    entry({ id: "e1", weekday: 1, period: 1 }),
    entry({
      id: "e2",
      kind: "planning",
      class_id: null,
      discipline_id: null,
      teacher_id: "t1",
      planning_category_id: "p1",
      weekday: 1,
      period: 2,
    }),
  ],
  classes: [{ id: "c1", name: "1º Ano A" }],
  disciplines: [
    {
      id: "d1",
      name: "Matemática",
      short_name: "MAT",
      color_key: "brand",
    } as DisciplineRow,
  ],
  teachers: [{ id: "t1", full_name: "Ana" }],
  environments: [],
  planningCategories: [
    { id: "p1", name: "Planejamento presencial" } as PlanningCategoryRow,
  ],
} as unknown as ScheduleVersionDetail;

const settings = {
  id: 1,
  school_name: "Escola Teste",
  timezone: "America/Sao_Paulo",
  lesson_minutes: 50,
  days_per_week: 5,
  periods_per_day: 3,
  active_weekdays: [1, 2, 3, 4, 5],
  created_at: "",
  updated_at: "",
} as SchoolSettingsRow;

async function loadWorkbook(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  return workbook;
}

function sheetText(workbook: ExcelJS.Workbook, name: string): string {
  const sheet = workbook.getWorksheet(name);
  if (!sheet) return "";
  const values: string[] = [];
  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      values.push(String(cell.text ?? ""));
    });
  });
  return values.join(" ");
}

describe("exportação XLSX", () => {
  it("gera as cinco abas com aulas e planejamento", async () => {
    const workbook = await loadWorkbook(
      await buildScheduleWorkbook({
        detail,
        settings,
        scope: { kind: "all" },
        loads: new Map([["t1", { teaching: 20, planning: 5 }]]),
      }),
    );

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Horários das turmas",
      "Horários dos professores",
      "Carga horária",
      "Planejamento docente",
      "Resumo geral",
    ]);

    expect(sheetText(workbook, "Horários das turmas")).toContain("MAT");
    expect(sheetText(workbook, "Horários das turmas")).toContain("1º Ano A");
    expect(sheetText(workbook, "Horários dos professores")).toContain(
      "Planejamento",
    );
    expect(sheetText(workbook, "Resumo geral")).toContain("Montagem de teste");
  });

  it("exporta só a turma quando o escopo é de turma", async () => {
    const workbook = await loadWorkbook(
      await buildScheduleWorkbook({
        detail,
        settings,
        scope: { kind: "class", id: "c1" },
        loads: new Map(),
      }),
    );

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Horário da turma",
      "Resumo geral",
    ]);
    expect(sheetText(workbook, "Horário da turma")).not.toContain(
      "Planejamento",
    );
  });

  it("exporta só o professor quando o escopo é docente", async () => {
    const workbook = await loadWorkbook(
      await buildScheduleWorkbook({
        detail,
        settings,
        scope: { kind: "teacher", id: "t1" },
        loads: new Map([["t1", { teaching: 20, planning: 5 }]]),
      }),
    );

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Horário do professor",
      "Carga horária",
      "Planejamento docente",
      "Resumo geral",
    ]);
    expect(sheetText(workbook, "Horário do professor")).toContain("1º Ano A");
  });

  it("modelo de importação traz as abas e instruções", async () => {
    const workbook = await loadWorkbook(await buildImportTemplate());

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Disciplinas",
      "Professores",
      "Turmas",
      "Grade das turmas",
      "Ambientes",
      "Instruções",
    ]);
  });
});

describe("exportação PDF", () => {
  it("gera um PDF válido com as grades", async () => {
    const buffer = await buildSchedulePdf({
      detail,
      settings,
      scope: { kind: "all" },
    });

    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
