import { describe, expect, it } from "vitest";

import type { ImportLookup, RawWorkbook } from "@/lib/import/types";
import { validateImport } from "@/lib/import/validate";
import type {
  ClassRow,
  DisciplineRow,
  EnvironmentRow,
  TeacherRow,
} from "@/lib/types/database";

const MAT_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const MARIA_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";

const discipline = {
  id: MAT_ID,
  name: "Matemática",
  short_name: "MAT",
  color_key: "brand",
  default_weekly_periods: null,
  allows_consecutive: true,
  requires_environment: false,
  pedagogical_notes: null,
  status: "active",
  created_at: "",
  updated_at: "",
} as DisciplineRow;

const teacher = {
  id: MARIA_ID,
  profile_id: null,
  full_name: "Maria de Souza",
  functional_id: "FUNC-1",
  email: "maria@escola.com",
  phone: null,
  contract_hours: 40,
  weekly_teaching_periods: 20,
  weekly_planning_periods: 10,
  notes: null,
  status: "active",
  created_at: "",
  updated_at: "",
} as TeacherRow;

const lookup: ImportLookup = {
  weekdays: [1, 2, 3, 4, 5],
  periodsPerDay: 9,
  disciplines: [discipline],
  teachers: [teacher],
  classes: [],
  environments: [
    {
      id: "3f2504e0-4f89-41d3-9a0c-0305e82c3303",
      name: "Biblioteca",
      status: "active",
    } as EnvironmentRow,
  ],
  teacherDisciplineIds: { [MARIA_ID]: [MAT_ID] },
};

function raw(overrides: Partial<RawWorkbook> = {}): RawWorkbook {
  return {
    disciplines: [],
    teachers: [],
    classes: [],
    grades: [],
    environments: [],
    ...overrides,
  };
}

const classRow = {
  nome: "1º Ano A",
  serie: "1º Ano",
  turno: "manha",
  alunos: "30",
  dias_letivos: "5",
  periodos_por_dia: "9",
};

describe("validação da importação", () => {
  it("monta o plano de disciplinas, professores, turma e ambiente", () => {
    const plan = validateImport(
      raw({
        disciplines: [
          {
            sigla: "POR",
            nome: "Português",
            cor: "sky",
            periodos_referencia: "5",
            exige_ambiente: "NAO",
            aulas_consecutivas: "SIM",
          },
        ],
        teachers: [
          {
            nome: "Ana",
            matricula: "FUNC-2",
            regencia_periodos: "45",
            planejamento_periodos: "5",
            disciplinas: "POR",
          },
        ],
        classes: [classRow],
        grades: [
          { turma: "1º Ano A", disciplina: "POR", periodos: "45", professor: "Ana" },
        ],
        environments: [
          {
            nome: "Sala Maker",
            capacidade: "20",
            disciplinas: "POR",
            professores: "Ana",
            turmas: "1º Ano A",
          },
        ],
      }),
      lookup,
    );

    expect(plan.summary.errors).toBe(0);
    expect(plan.summary.create).toBe(4);
    expect(plan.summary.update).toBe(0);
    expect(plan.records.map((record) => record.entity).sort()).toEqual([
      "class",
      "discipline",
      "environment",
      "teacher",
    ]);

    const classRecord = plan.records.find((record) => record.entity === "class");
    expect(classRecord?.payload.disciplines).toEqual([
      {
        discipline_sigla: "POR",
        weekly_periods: 45,
        teacher_matricula: null,
        teacher_name: "Ana",
      },
    ]);
  });

  it("recusa grade cuja soma não fecha a capacidade", () => {
    const plan = validateImport(
      raw({
        classes: [classRow],
        grades: [
          { turma: "1º Ano A", disciplina: "MAT", periodos: "40", professor: "" },
        ],
      }),
      lookup,
    );

    expect(plan.summary.errors).toBeGreaterThan(0);
    expect(plan.records.some((record) => record.entity === "class")).toBe(false);
    expect(
      plan.issues.some((issue) => issue.message.includes("capacidade")),
    ).toBe(true);
  });

  it("recusa professor não habilitado na disciplina", () => {
    const plan = validateImport(
      raw({
        disciplines: [{ sigla: "POR", nome: "Português" }],
        classes: [classRow],
        grades: [
          {
            turma: "1º Ano A",
            disciplina: "POR",
            periodos: "45",
            professor: "Maria de Souza",
          },
        ],
      }),
      lookup,
    );

    expect(
      plan.issues.some(
        (issue) =>
          issue.severity === "error" &&
          issue.message.includes("não é habilitado"),
      ),
    ).toBe(true);
  });

  it("recusa disciplina desconhecida na grade", () => {
    const plan = validateImport(
      raw({
        classes: [classRow],
        grades: [
          { turma: "1º Ano A", disciplina: "XYZ", periodos: "45" },
        ],
      }),
      lookup,
    );

    expect(
      plan.issues.some((issue) => issue.message.includes("Disciplina desconhecida")),
    ).toBe(true);
  });

  it("atualiza disciplina existente em vez de duplicar", () => {
    const plan = validateImport(
      raw({
        disciplines: [{ sigla: "MAT", nome: "Matemática II" }],
      }),
      lookup,
    );

    expect(plan.records).toHaveLength(1);
    expect(plan.records[0]).toMatchObject({
      entity: "discipline",
      action: "update",
      payload: { id: MAT_ID, name: "Matemática II" },
    });
  });

  it("mantém as habilitações existentes quando a coluna fica vazia", () => {
    const plan = validateImport(
      raw({
        teachers: [
          {
            nome: "Maria de Souza",
            matricula: "FUNC-1",
            regencia_periodos: "20",
            planejamento_periodos: "10",
          },
        ],
      }),
      lookup,
    );

    const record = plan.records.find((item) => item.entity === "teacher");
    expect(record?.action).toBe("update");
    expect(record?.payload.discipline_siglas).toEqual(["mat"]);
  });

  it("avisa e não altera ambiente já existente", () => {
    const plan = validateImport(
      raw({
        environments: [{ nome: "Biblioteca", capacidade: "50" }],
      }),
      lookup,
    );

    expect(plan.records).toHaveLength(0);
    expect(
      plan.issues.some(
        (issue) =>
          issue.severity === "warning" && issue.message.includes("já existe"),
      ),
    ).toBe(true);
  });

  it("avisa quando a turma existente não tem grade no arquivo", () => {
    const existingClass = {
      id: "3f2504e0-4f89-41d3-9a0c-0305e82c3304",
      name: "2º Ano A",
      grade_level: "2º Ano",
      shift: "morning",
      student_count: null,
      days_per_week: 5,
      periods_per_day: 9,
      weekly_capacity: 45,
      notes: null,
      status: "active",
      created_at: "",
      updated_at: "",
    } as ClassRow;

    const plan = validateImport(
      raw({ classes: [{ nome: "2º Ano A", serie: "2º Ano" }] }),
      { ...lookup, classes: [existingClass] },
    );

    expect(plan.records).toHaveLength(0);
    expect(
      plan.issues.some(
        (issue) =>
          issue.severity === "warning" && issue.message.includes("mantida como está"),
      ),
    ).toBe(true);
  });
});
