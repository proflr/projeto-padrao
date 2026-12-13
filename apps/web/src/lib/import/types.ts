import type {
  ClassRow,
  ClassShift,
  DisciplineRow,
  EnvironmentRow,
  TeacherRow,
} from "@/lib/types/database";

export type RawRow = Record<string, string>;

export type RawWorkbook = {
  disciplines: RawRow[];
  teachers: RawRow[];
  classes: RawRow[];
  grades: RawRow[];
  environments: RawRow[];
};

export type ImportLookup = {
  weekdays: number[];
  periodsPerDay: number;
  disciplines: DisciplineRow[];
  teachers: TeacherRow[];
  classes: ClassRow[];
  environments: EnvironmentRow[];
  teacherDisciplineIds: Record<string, string[]>;
};

export type ImportAction = "create" | "update";

export type ImportIssue = {
  sheet: string;
  row: number;
  severity: "error" | "warning";
  message: string;
};

export type DisciplineImportPayload = {
  id?: string;
  name: string;
  short_name: string;
  color_key: string;
  default_weekly_periods: number | null;
  requires_environment: boolean;
  allows_consecutive: boolean;
};

export type TeacherImportPayload = {
  id?: string;
  full_name: string;
  functional_id: string | null;
  email: string | null;
  phone: string | null;
  contract_hours: number | null;
  weekly_teaching_periods: number;
  weekly_planning_periods: number;
  profile_id: string | null;
  notes: string | null;
  /** Siglas resolvidas para ids na hora de aplicar, após criar as disciplinas. */
  discipline_siglas: string[];
};

export type ClassImportPayload = {
  id?: string;
  name: string;
  grade_level: string;
  shift: ClassShift;
  student_count: number | null;
  days_per_week: number;
  periods_per_day: number;
  notes: string | null;
  disciplines: {
    discipline_sigla: string;
    weekly_periods: number;
    teacher_matricula: string | null;
    teacher_name: string | null;
  }[];
};

export type EnvironmentImportPayload = {
  name: string;
  description: string | null;
  capacity: number | null;
  discipline_siglas: string[];
  teacher_names: string[];
  class_names: string[];
  blocks: { weekday: number; period: number }[];
};

export type ImportPlanRecord =
  | {
      entity: "discipline";
      action: ImportAction;
      sheet: string;
      row: number;
      key: string;
      payload: DisciplineImportPayload;
    }
  | {
      entity: "teacher";
      action: ImportAction;
      sheet: string;
      row: number;
      key: string;
      payload: TeacherImportPayload;
    }
  | {
      entity: "class";
      action: ImportAction;
      sheet: string;
      row: number;
      key: string;
      payload: ClassImportPayload;
    }
  | {
      entity: "environment";
      action: ImportAction;
      sheet: string;
      row: number;
      key: string;
      payload: EnvironmentImportPayload;
    };

export type ImportPlan = {
  records: ImportPlanRecord[];
  issues: ImportIssue[];
  summary: {
    create: number;
    update: number;
    errors: number;
    warnings: number;
    total: number;
  };
};

export type ImportApplyResult = {
  results: {
    entity: string;
    key: string;
    ok: boolean;
    error?: string;
  }[];
  summary: { succeeded: number; failed: number };
};
