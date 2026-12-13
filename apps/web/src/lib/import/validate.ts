import { DISCIPLINE_COLORS, isDisciplineColorKey } from "@/lib/discipline-colors";
import type {
  ClassImportPayload,
  DisciplineImportPayload,
  ImportIssue,
  ImportLookup,
  ImportPlan,
  ImportPlanRecord,
  RawWorkbook,
  TeacherImportPayload,
} from "@/lib/import/types";
import type { ClassShift } from "@/lib/types/database";

const MAX_ISSUES = 300;

const SHIFTS: Record<string, ClassShift> = {
  manha: "morning",
  morning: "morning",
  tarde: "afternoon",
  afternoon: "afternoon",
  noite: "evening",
  evening: "evening",
  integral: "full_time",
  "tempo integral": "full_time",
  full_time: "full_time",
};

export function normalizeKey(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const normalize = normalizeKey;

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

function splitList(value: string | undefined): string[] {
  return [
    ...new Set(
      clean(value)
        .split(/[;,|]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function parseInteger(
  value: string | undefined,
): { blank: boolean; value: number | null } {
  const text = clean(value);
  if (!text) return { blank: true, value: null };
  const number = Number(text.replace(",", "."));
  return { blank: false, value: Number.isInteger(number) ? number : null };
}

function parseBool(value: string | undefined): boolean | null {
  const text = normalize(value);
  if (!text) return null;
  if (["sim", "s", "true", "1", "yes", "y"].includes(text)) return true;
  if (["nao", "n", "false", "0", "no"].includes(text)) return false;
  return null;
}

function resolveColor(value: string): string | null {
  const text = normalize(value);
  if (!text) return null;
  if (isDisciplineColorKey(text)) return text;
  const found = Object.entries(DISCIPLINE_COLORS).find(
    ([, color]) => normalize(color.label) === text,
  );
  return found ? found[0] : null;
}

type TeacherAccess = {
  siglas: Set<string>;
  load: number;
  label: string;
  ambiguous?: boolean;
};

/**
 * Valida o conteúdo do arquivo contra os cadastros atuais e monta um plano do
 * que seria criado/atualizado. Não grava nada: a confirmação é uma etapa
 * separada e só acontece sem erros.
 */
export function validateImport(
  raw: RawWorkbook,
  lookup: ImportLookup,
): ImportPlan {
  const records: ImportPlanRecord[] = [];
  const issues: ImportIssue[] = [];
  let errorCount = 0;
  let warningCount = 0;

  const report = (
    sheet: string,
    row: number,
    severity: "error" | "warning",
    message: string,
  ) => {
    if (severity === "error") errorCount += 1;
    else warningCount += 1;

    if (issues.length < MAX_ISSUES) {
      issues.push({ sheet, row, severity, message });
    }
  };

  const disciplineBySigla = new Map(
    lookup.disciplines.map((discipline) => [
      normalize(discipline.short_name),
      discipline,
    ]),
  );
  const disciplineById = new Map(
    lookup.disciplines.map((discipline) => [discipline.id, discipline]),
  );
  const teacherByFunctional = new Map(
    lookup.teachers
      .filter((teacher) => teacher.functional_id)
      .map((teacher) => [normalize(teacher.functional_id), teacher]),
  );
  const teacherByEmail = new Map(
    lookup.teachers
      .filter((teacher) => teacher.email)
      .map((teacher) => [normalize(teacher.email), teacher]),
  );
  const teacherByName = new Map(
    lookup.teachers.map((teacher) => [normalize(teacher.full_name), teacher]),
  );
  const classByName = new Map(
    lookup.classes.map((schoolClass) => [normalize(schoolClass.name), schoolClass]),
  );
  const environmentByName = new Map(
    lookup.environments.map((environment) => [
      normalize(environment.name),
      environment,
    ]),
  );

  const plannedDisciplines = new Map<string, DisciplineImportPayload>();
  const teacherAccess = new Map<string, TeacherAccess>();

  const registerTeacher = (keys: string[], access: TeacherAccess) => {
    for (const key of keys) {
      if (!key) continue;
      const existing = teacherAccess.get(key);
      if (existing && existing.label !== access.label) {
        teacherAccess.set(key, { ...access, ambiguous: true });
      } else if (!existing) {
        teacherAccess.set(key, access);
      }
    }
  };

  const existingTeacherSiglas = (teacherId: string) =>
    new Set(
      (lookup.teacherDisciplineIds[teacherId] ?? [])
        .map((id) => disciplineById.get(id)?.short_name)
        .filter((value): value is string => Boolean(value))
        .map((value) => normalize(value)),
    );

  for (const teacher of lookup.teachers) {
    registerTeacher(
      [
        normalize(teacher.functional_id),
        normalize(teacher.email),
        normalize(teacher.full_name),
      ],
      {
        siglas: existingTeacherSiglas(teacher.id),
        load: teacher.weekly_teaching_periods,
        label: teacher.full_name,
      },
    );
  }

  // -------------------------------------------------------------------------
  // Disciplinas
  // -------------------------------------------------------------------------
  const seenDisciplines = new Set<string>();

  raw.disciplines.forEach((row, index) => {
    const line = index + 2;
    const sigla = clean(row.sigla).toUpperCase();
    const nome = clean(row.nome);

    if (!sigla && !nome) return;

    if (sigla.length < 2 || sigla.length > 10) {
      report(
        "Disciplinas",
        line,
        "error",
        "A sigla deve ter entre 2 e 10 caracteres.",
      );
      return;
    }

    if (nome.length < 2) {
      report("Disciplinas", line, "error", "Informe o nome da disciplina.");
      return;
    }

    const key = normalize(sigla);

    if (seenDisciplines.has(key)) {
      report(
        "Disciplinas",
        line,
        "error",
        `A sigla ${sigla} aparece mais de uma vez no arquivo.`,
      );
      return;
    }

    seenDisciplines.add(key);
    const existing = disciplineBySigla.get(key);

    let colorKey = existing?.color_key ?? "brand";
    if (clean(row.cor)) {
      const resolved = resolveColor(row.cor);
      if (!resolved) {
        report(
          "Disciplinas",
          line,
          "error",
          `Cor desconhecida: ${row.cor}. Use uma das cores do cadastro.`,
        );
      } else {
        colorKey = resolved;
      }
    }

    const reference = parseInteger(row.periodos_referencia);
    if (!reference.blank && reference.value === null) {
      report(
        "Disciplinas",
        line,
        "error",
        "Períodos de referência devem ser um número inteiro.",
      );
    }

    const requiresEnvironment = parseBool(row.exige_ambiente);
    if (clean(row.exige_ambiente) && requiresEnvironment === null) {
      report("Disciplinas", line, "error", "exige_ambiente deve ser SIM ou NAO.");
    }

    const allowsConsecutive = parseBool(row.aulas_consecutivas);
    if (clean(row.aulas_consecutivas) && allowsConsecutive === null) {
      report(
        "Disciplinas",
        line,
        "error",
        "aulas_consecutivas deve ser SIM ou NAO.",
      );
    }

    const payload: DisciplineImportPayload = {
      id: existing?.id,
      name: nome,
      short_name: sigla,
      color_key: colorKey,
      default_weekly_periods:
        reference.value ?? existing?.default_weekly_periods ?? null,
      requires_environment:
        requiresEnvironment ?? existing?.requires_environment ?? false,
      allows_consecutive:
        allowsConsecutive ?? existing?.allows_consecutive ?? true,
    };

    plannedDisciplines.set(key, payload);
    records.push({
      entity: "discipline",
      action: existing ? "update" : "create",
      sheet: "Disciplinas",
      row: line,
      key: sigla,
      payload,
    });
  });

  // -------------------------------------------------------------------------
  // Professores
  // -------------------------------------------------------------------------
  const seenTeachers = new Set<string>();

  raw.teachers.forEach((row, index) => {
    const line = index + 2;
    const nome = clean(row.nome);
    const matricula = clean(row.matricula);
    const email = clean(row.email);

    if (!nome && !matricula && !email) return;

    if (nome.length < 2) {
      report("Professores", line, "error", "Informe o nome do professor.");
      return;
    }

    const existing =
      (matricula && teacherByFunctional.get(normalize(matricula))) ||
      (email && teacherByEmail.get(normalize(email))) ||
      teacherByName.get(normalize(nome)) ||
      undefined;

    const identity = normalize(matricula || email || nome);

    if (seenTeachers.has(identity)) {
      report(
        "Professores",
        line,
        "error",
        `O professor ${matricula || email || nome} aparece mais de uma vez no arquivo.`,
      );
      return;
    }
    seenTeachers.add(identity);

    const teaching = parseInteger(row.regencia_periodos);
    if (
      teaching.blank ||
      teaching.value === null ||
      teaching.value < 0 ||
      teaching.value > 60
    ) {
      report(
        "Professores",
        line,
        "error",
        "Informe a regência em períodos (inteiro de 0 a 60).",
      );
      return;
    }

    const planning = parseInteger(row.planejamento_periodos);
    if (!planning.blank && (planning.value === null || planning.value < 0 || planning.value > 60)) {
      report(
        "Professores",
        line,
        "error",
        "Planejamento deve ser um inteiro de 0 a 60 períodos.",
      );
    }

    const contract = parseInteger(row.horas_contratuais);
    if (!contract.blank && (contract.value === null || contract.value < 0)) {
      report("Professores", line, "error", "Horas contratuais inválidas.");
    }

    const siglas = splitList(row.disciplinas).map((item) =>
      normalize(item.toUpperCase()),
    );

    const validSiglas: string[] = [];
    for (const sigla of siglas) {
      if (plannedDisciplines.has(sigla) || disciplineBySigla.has(sigla)) {
        validSiglas.push(sigla);
      } else {
        report(
          "Professores",
          line,
          "error",
          `Disciplina desconhecida: ${sigla}. Cadastre-a na aba Disciplinas.`,
        );
      }
    }

    const existingSiglas = existing
      ? [...existingTeacherSiglas(existing.id)]
      : [];
    const finalSiglas = validSiglas.length > 0 ? validSiglas : existingSiglas;

    const payload: TeacherImportPayload = {
      id: existing?.id,
      full_name: nome,
      functional_id: matricula || existing?.functional_id || null,
      email: email || existing?.email || null,
      phone: clean(row.telefone) || existing?.phone || null,
      contract_hours:
        contract.value ?? existing?.contract_hours ?? null,
      weekly_teaching_periods: teaching.value,
      weekly_planning_periods:
        planning.value ?? existing?.weekly_planning_periods ?? 0,
      profile_id: existing?.profile_id ?? null,
      notes: existing?.notes ?? null,
      discipline_siglas: finalSiglas,
    };

    records.push({
      entity: "teacher",
      action: existing ? "update" : "create",
      sheet: "Professores",
      row: line,
      key: nome,
      payload,
    });

    registerTeacher(
      [
        normalize(payload.functional_id),
        normalize(payload.email),
        normalize(nome),
      ],
      {
        siglas: new Set(finalSiglas),
        load: payload.weekly_teaching_periods,
        label: nome,
      },
    );
  });

  // -------------------------------------------------------------------------
  // Turmas
  // -------------------------------------------------------------------------
  type ClassInput = {
    line: number;
    name: string;
    gradeLevel: string;
    shift: ClassShift;
    studentCount: number | null;
    days: number;
    periods: number;
    existing?: (typeof lookup.classes)[number];
    fromGradeOnly: boolean;
  };

  const classInputs = new Map<string, ClassInput>();

  raw.classes.forEach((row, index) => {
    const line = index + 2;
    const nome = clean(row.nome);

    if (!nome) return;

    const key = normalize(nome);

    if (classInputs.has(key)) {
      report("Turmas", line, "error", `A turma ${nome} aparece mais de uma vez.`);
      return;
    }

    const existing = classByName.get(key);
    const gradeLevel = clean(row.serie) || existing?.grade_level || "";

    if (gradeLevel.length < 1) {
      report("Turmas", line, "error", "Informe a série da turma.");
    }

    const shift = SHIFTS[normalize(row.turno)];
    if (clean(row.turno) && !shift) {
      report(
        "Turmas",
        line,
        "error",
        "Turno inválido. Use manha, tarde, noite ou integral.",
      );
    }

    const students = parseInteger(row.alunos);
    const dayCount = parseInteger(row.dias_letivos);
    const periodCount = parseInteger(row.periodos_por_dia);

    if (!dayCount.blank && (dayCount.value === null || dayCount.value < 1 || dayCount.value > 7)) {
      report("Turmas", line, "error", "Dias letivos devem ser de 1 a 7.");
    }
    if (
      !periodCount.blank &&
      (periodCount.value === null || periodCount.value < 1 || periodCount.value > 20)
    ) {
      report("Turmas", line, "error", "Períodos por dia devem ser de 1 a 20.");
    }

    classInputs.set(key, {
      line,
      name: nome,
      gradeLevel,
      shift: shift ?? existing?.shift ?? "morning",
      studentCount:
        students.value ?? existing?.student_count ?? null,
      days:
        dayCount.value ??
        existing?.days_per_week ??
        lookup.weekdays.length,
      periods:
        periodCount.value ??
        existing?.periods_per_day ??
        lookup.periodsPerDay,
      existing,
      fromGradeOnly: false,
    });
  });

  // -------------------------------------------------------------------------
  // Grade das turmas
  // -------------------------------------------------------------------------
  type GradeRow = {
    line: number;
    sigla: string;
    periods: number;
    teacherMatricula: string | null;
    teacherName: string | null;
  };

  const gradesByClass = new Map<string, GradeRow[]>();

  raw.grades.forEach((row, index) => {
    const line = index + 2;
    const turma = clean(row.turma);
    const sigla = clean(row.disciplina).toUpperCase();
    const periods = parseInteger(row.periodos);
    const professor = clean(row.professor);

    if (!turma && !sigla && !professor && periods.blank) return;

    if (!turma) {
      report("Grade das turmas", line, "error", "Informe a turma.");
      return;
    }

    const classKey = normalize(turma);

    if (!classInputs.has(classKey)) {
      const existing = classByName.get(classKey);

      if (!existing) {
        report(
          "Grade das turmas",
          line,
          "error",
          `Turma desconhecida: ${turma}. Cadastre-a na aba Turmas.`,
        );
        return;
      }

      classInputs.set(classKey, {
        line,
        name: existing.name,
        gradeLevel: existing.grade_level,
        shift: existing.shift,
        studentCount: existing.student_count,
        days: existing.days_per_week,
        periods: existing.periods_per_day,
        existing,
        fromGradeOnly: true,
      });
    }

    if (!sigla) {
      report("Grade das turmas", line, "error", "Informe a disciplina.");
      return;
    }

    if (!plannedDisciplines.has(normalize(sigla)) && !disciplineBySigla.has(normalize(sigla))) {
      report(
        "Grade das turmas",
        line,
        "error",
        `Disciplina desconhecida: ${sigla}.`,
      );
      return;
    }

    if (periods.blank || periods.value === null || periods.value < 1) {
      report(
        "Grade das turmas",
        line,
        "error",
        "Informe os períodos (inteiro maior que zero).",
      );
      return;
    }

    let teacherName: string | null = null;
    let teacherMatricula: string | null = null;

    if (professor) {
      const access = teacherAccess.get(normalize(professor));

      if (!access) {
        report(
          "Grade das turmas",
          line,
          "error",
          `Professor desconhecido: ${professor}.`,
        );
        return;
      }

      if (access.ambiguous) {
        report(
          "Grade das turmas",
          line,
          "error",
          `Há mais de um professor chamado ${professor}. Use a matrícula.`,
        );
        return;
      }

      if (!access.siglas.has(normalize(sigla))) {
        report(
          "Grade das turmas",
          line,
          "error",
          `${professor} não é habilitado em ${sigla}.`,
        );
        return;
      }

      teacherName = professor;
      const teacher = teacherByFunctional.get(normalize(professor));
      teacherMatricula = teacher?.functional_id ?? null;
    }

    const list = gradesByClass.get(classKey) ?? [];
    list.push({ line, sigla, periods: periods.value, teacherMatricula, teacherName });
    gradesByClass.set(classKey, list);
  });

  for (const [classKey, input] of classInputs) {
    const gradeRows = gradesByClass.get(classKey) ?? [];

    if (gradeRows.length === 0) {
      if (input.existing) {
        report(
          "Turmas",
          input.line,
          "warning",
          `${input.name} já existe e não tem grade no arquivo; ela será mantida como está.`,
        );
      } else {
        report(
          "Turmas",
          input.line,
          "error",
          `${input.name} não tem grade na aba Grade das turmas.`,
        );
      }
      continue;
    }

    const capacity = input.days * input.periods;
    const total = gradeRows.reduce((sum, item) => sum + item.periods, 0);

    if (total !== capacity) {
      report(
        "Grade das turmas",
        gradeRows[0].line,
        "error",
        `${input.name}: a grade soma ${total} períodos, mas a capacidade é ${capacity} (${input.days} dias × ${input.periods}).`,
      );
      continue;
    }

    const seen = new Set<string>();
    let duplicated = false;
    for (const item of gradeRows) {
      const sigla = normalize(item.sigla);
      if (seen.has(sigla)) {
        report(
          "Grade das turmas",
          item.line,
          "error",
          `${input.name}: a disciplina ${item.sigla} aparece mais de uma vez.`,
        );
        duplicated = true;
      }
      seen.add(sigla);
    }

    if (duplicated) continue;

    // Carga do professor dentro desta turma
    const byTeacher = new Map<string, number>();
    for (const item of gradeRows) {
      if (!item.teacherName) continue;
      const access = teacherAccess.get(normalize(item.teacherName));
      if (!access) continue;
      byTeacher.set(
        access.label,
        (byTeacher.get(access.label) ?? 0) + item.periods,
      );
    }

    let overloaded = false;
    for (const [label, assigned] of byTeacher) {
      const access = [...teacherAccess.values()].find(
        (item) => item.label === label,
      );
      if (access && assigned > access.load) {
        report(
          "Grade das turmas",
          input.line,
          "error",
          `${label}: ${assigned} períodos nesta turma, acima da regência cadastrada (${access.load}).`,
        );
        overloaded = true;
      }
    }

    if (overloaded) continue;

    const payload: ClassImportPayload = {
      id: input.existing?.id,
      name: input.name,
      grade_level: input.gradeLevel,
      shift: input.shift,
      student_count: input.studentCount,
      days_per_week: input.days,
      periods_per_day: input.periods,
      notes: input.existing?.notes ?? null,
      disciplines: gradeRows.map((item) => ({
        discipline_sigla: item.sigla,
        weekly_periods: item.periods,
        teacher_matricula: item.teacherMatricula,
        teacher_name: item.teacherName,
      })),
    };

    records.push({
      entity: "class",
      action: input.existing ? "update" : "create",
      sheet: "Grade das turmas",
      row: gradeRows[0].line,
      key: input.name,
      payload,
    });
  }

  // -------------------------------------------------------------------------
  // Ambientes
  // -------------------------------------------------------------------------
  raw.environments.forEach((row, index) => {
    const line = index + 2;
    const nome = clean(row.nome);

    if (!nome) return;

    const existing = environmentByName.get(normalize(nome));

    if (existing) {
      report(
        "Ambientes",
        line,
        "warning",
        `${nome} já existe; o ambiente não será alterado por esta importação.`,
      );
      return;
    }

    const capacity = parseInteger(row.capacidade);
    if (!capacity.blank && (capacity.value === null || capacity.value < 0 || capacity.value > 999)) {
      report("Ambientes", line, "error", "Capacidade inválida (0 a 999).");
    }

    const siglas = splitList(row.disciplinas).map((item) =>
      item.toUpperCase(),
    );
    for (const sigla of siglas) {
      if (!plannedDisciplines.has(normalize(sigla)) && !disciplineBySigla.has(normalize(sigla))) {
        report("Ambientes", line, "error", `Disciplina desconhecida: ${sigla}.`);
      }
    }

    const teacherNames = splitList(row.professores);
    for (const teacher of teacherNames) {
      if (!teacherAccess.has(normalize(teacher))) {
        report("Ambientes", line, "error", `Professor desconhecido: ${teacher}.`);
      }
    }

    const classNames = splitList(row.turmas);
    for (const schoolClass of classNames) {
      if (!classInputs.has(normalize(schoolClass)) && !classByName.has(normalize(schoolClass))) {
        report("Ambientes", line, "error", `Turma desconhecida: ${schoolClass}.`);
      }
    }

    records.push({
      entity: "environment",
      action: "create",
      sheet: "Ambientes",
      row: line,
      key: nome,
      payload: {
        name: nome,
        description: clean(row.descricao) || null,
        capacity: capacity.value,
        discipline_siglas: siglas,
        teacher_names: teacherNames,
        class_names: classNames,
        blocks: [],
      },
    });
  });

  if (issues.length >= MAX_ISSUES) {
    issues.push({
      sheet: "—",
      row: 0,
      severity: "warning",
      message: "A lista de ocorrências foi resumida. Corrija os primeiros erros e valide novamente.",
    });
  }

  return {
    records,
    issues,
    summary: {
      create: records.filter((record) => record.action === "create").length,
      update: records.filter((record) => record.action === "update").length,
      errors: errorCount,
      warnings: warningCount,
      total: records.length,
    },
  };
}
