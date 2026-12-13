export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "admin" | "coordination" | "teacher" | "management";
export type ProfileStatus = "active" | "inactive";
export type EntityStatus = "active" | "inactive";

export type ProfileRow = {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  status: ProfileStatus;
  phone: string | null;
  created_at: string;
  updated_at: string;
};

export type SchoolSettingsRow = {
  id: number;
  school_name: string;
  timezone: string;
  lesson_minutes: number;
  days_per_week: number;
  periods_per_day: number;
  active_weekdays: number[];
  created_at: string;
  updated_at: string;
};

export type AuditLogRow = {
  id: number;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Json;
  created_at: string;
};

export type DisciplineRow = {
  id: string;
  name: string;
  short_name: string;
  color_key: string;
  default_weekly_periods: number | null;
  allows_consecutive: boolean;
  requires_environment: boolean;
  pedagogical_notes: string | null;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
};

export type TeacherRow = {
  id: string;
  profile_id: string | null;
  full_name: string;
  functional_id: string | null;
  email: string | null;
  phone: string | null;
  contract_hours: number | null;
  weekly_teaching_periods: number;
  weekly_planning_periods: number;
  notes: string | null;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
};

export type TeacherDisciplineRow = {
  teacher_id: string;
  discipline_id: string;
  created_at: string;
};

export type ClassShift = "morning" | "afternoon" | "evening" | "full_time";

export type ClassRow = {
  id: string;
  name: string;
  grade_level: string;
  shift: ClassShift;
  student_count: number | null;
  days_per_week: number;
  periods_per_day: number;
  weekly_capacity: number;
  notes: string | null;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
};

export type ClassDisciplineRow = {
  class_id: string;
  discipline_id: string;
  teacher_id: string | null;
  weekly_periods: number;
  created_at: string;
};

export type AvailabilityStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "changes_requested";

export type AvailabilityKind = "preferred" | "unavailable";

export type AvailabilitySubmissionRow = {
  id: string;
  teacher_id: string;
  status: AvailabilityStatus;
  notes: string | null;
  review_notes: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AvailabilitySlotRow = {
  submission_id: string;
  weekday: number;
  period: number;
  kind: AvailabilityKind;
};

export type EnvironmentRow = {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  restrictions: string | null;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
};

export type EnvironmentBlockRow = {
  environment_id: string;
  weekday: number;
  period: number;
};

export type EnvironmentDisciplineRow = {
  environment_id: string;
  discipline_id: string;
};

export type EnvironmentTeacherRow = {
  environment_id: string;
  teacher_id: string;
};

export type EnvironmentClassRow = {
  environment_id: string;
  class_id: string;
};

export type PlanningCategoryRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  color_key: string;
  requires_presence: boolean;
  default_weekly_periods: number | null;
  allowed_weekdays: number[];
  allowed_periods: number[];
  sort_order: number;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
};

export type ReservationStatus = "reserved" | "cancelled";

export type EnvironmentReservationRow = {
  id: string;
  environment_id: string;
  teacher_id: string;
  class_id: string | null;
  reservation_date: string;
  period: number;
  notes: string | null;
  status: ReservationStatus;
  created_by: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ScheduleVersionStatus =
  | "draft"
  | "approved"
  | "superseded"
  | "archived";

export type ScheduleEntryKind = "lesson" | "planning";

export type ScheduleVersionRow = {
  id: string;
  name: string;
  status: ScheduleVersionStatus;
  mode: "complete" | "partial" | "manual";
  engine_status: string | null;
  stats: Json;
  diagnostics: Json;
  preferences: Json;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  base_version_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ScheduleEntryRow = {
  id: string;
  version_id: string;
  kind: ScheduleEntryKind;
  class_id: string | null;
  discipline_id: string | null;
  teacher_id: string | null;
  environment_id: string | null;
  planning_category_id: string | null;
  weekday: number;
  period: number;
  locked: boolean;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          full_name: string;
          email: string;
          role?: UserRole;
          status?: ProfileStatus;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: UserRole;
          status?: ProfileStatus;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      school_settings: {
        Row: SchoolSettingsRow;
        Insert: {
          id?: number;
          school_name?: string;
          timezone?: string;
          lesson_minutes?: number;
          days_per_week?: number;
          periods_per_day?: number;
          active_weekdays?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          school_name?: string;
          timezone?: string;
          lesson_minutes?: number;
          days_per_week?: number;
          periods_per_day?: number;
          active_weekdays?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: AuditLogRow;
        Insert: {
          id?: number;
          actor_id?: string | null;
          action: string;
          entity: string;
          entity_id?: string | null;
          details?: Json;
          created_at?: string;
        };
        Update: {
          id?: number;
          actor_id?: string | null;
          action?: string;
          entity?: string;
          entity_id?: string | null;
          details?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      disciplines: {
        Row: DisciplineRow;
        Insert: {
          id?: string;
          name: string;
          short_name: string;
          color_key?: string;
          default_weekly_periods?: number | null;
          allows_consecutive?: boolean;
          requires_environment?: boolean;
          pedagogical_notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          short_name?: string;
          color_key?: string;
          default_weekly_periods?: number | null;
          allows_consecutive?: boolean;
          requires_environment?: boolean;
          pedagogical_notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teachers: {
        Row: TeacherRow;
        Insert: {
          id?: string;
          profile_id?: string | null;
          full_name: string;
          functional_id?: string | null;
          email?: string | null;
          phone?: string | null;
          contract_hours?: number | null;
          weekly_teaching_periods?: number;
          weekly_planning_periods?: number;
          notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string | null;
          full_name?: string;
          functional_id?: string | null;
          email?: string | null;
          phone?: string | null;
          contract_hours?: number | null;
          weekly_teaching_periods?: number;
          weekly_planning_periods?: number;
          notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_disciplines: {
        Row: TeacherDisciplineRow;
        Insert: {
          teacher_id: string;
          discipline_id: string;
          created_at?: string;
        };
        Update: {
          teacher_id?: string;
          discipline_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      classes: {
        Row: ClassRow;
        Insert: {
          id?: string;
          name: string;
          grade_level: string;
          shift?: ClassShift;
          student_count?: number | null;
          days_per_week?: number;
          periods_per_day?: number;
          notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          grade_level?: string;
          shift?: ClassShift;
          student_count?: number | null;
          days_per_week?: number;
          periods_per_day?: number;
          notes?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      class_disciplines: {
        Row: ClassDisciplineRow;
        Insert: {
          class_id: string;
          discipline_id: string;
          teacher_id?: string | null;
          weekly_periods: number;
          created_at?: string;
        };
        Update: {
          class_id?: string;
          discipline_id?: string;
          teacher_id?: string | null;
          weekly_periods?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      availability_submissions: {
        Row: AvailabilitySubmissionRow;
        Insert: {
          id?: string;
          teacher_id: string;
          status?: AvailabilityStatus;
          notes?: string | null;
          review_notes?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          teacher_id?: string;
          status?: AvailabilityStatus;
          notes?: string | null;
          review_notes?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      availability_slots: {
        Row: AvailabilitySlotRow;
        Insert: {
          submission_id: string;
          weekday: number;
          period: number;
          kind: AvailabilityKind;
        };
        Update: {
          submission_id?: string;
          weekday?: number;
          period?: number;
          kind?: AvailabilityKind;
        };
        Relationships: [];
      };
      environments: {
        Row: EnvironmentRow;
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          capacity?: number | null;
          restrictions?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          capacity?: number | null;
          restrictions?: string | null;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      environment_blocks: {
        Row: EnvironmentBlockRow;
        Insert: {
          environment_id: string;
          weekday: number;
          period: number;
        };
        Update: {
          environment_id?: string;
          weekday?: number;
          period?: number;
        };
        Relationships: [];
      };
      environment_disciplines: {
        Row: EnvironmentDisciplineRow;
        Insert: { environment_id: string; discipline_id: string };
        Update: { environment_id?: string; discipline_id?: string };
        Relationships: [];
      };
      environment_teachers: {
        Row: EnvironmentTeacherRow;
        Insert: { environment_id: string; teacher_id: string };
        Update: { environment_id?: string; teacher_id?: string };
        Relationships: [];
      };
      environment_classes: {
        Row: EnvironmentClassRow;
        Insert: { environment_id: string; class_id: string };
        Update: { environment_id?: string; class_id?: string };
        Relationships: [];
      };
      planning_categories: {
        Row: PlanningCategoryRow;
        Insert: {
          id?: string;
          key: string;
          name: string;
          description?: string | null;
          color_key?: string;
          requires_presence?: boolean;
          default_weekly_periods?: number | null;
          allowed_weekdays?: number[];
          allowed_periods?: number[];
          sort_order?: number;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          key?: string;
          name?: string;
          description?: string | null;
          color_key?: string;
          requires_presence?: boolean;
          default_weekly_periods?: number | null;
          allowed_weekdays?: number[];
          allowed_periods?: number[];
          sort_order?: number;
          status?: EntityStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      environment_reservations: {
        Row: EnvironmentReservationRow;
        Insert: {
          id?: string;
          environment_id: string;
          teacher_id: string;
          class_id?: string | null;
          reservation_date: string;
          period: number;
          notes?: string | null;
          status?: ReservationStatus;
          created_by?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          environment_id?: string;
          teacher_id?: string;
          class_id?: string | null;
          reservation_date?: string;
          period?: number;
          notes?: string | null;
          status?: ReservationStatus;
          created_by?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      schedule_versions: {
        Row: ScheduleVersionRow;
        Insert: {
          id?: string;
          name: string;
          status?: ScheduleVersionStatus;
          mode?: "complete" | "partial" | "manual";
          engine_status?: string | null;
          stats?: Json;
          diagnostics?: Json;
          preferences?: Json;
          created_by?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
          base_version_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          status?: ScheduleVersionStatus;
          mode?: "complete" | "partial" | "manual";
          engine_status?: string | null;
          stats?: Json;
          diagnostics?: Json;
          preferences?: Json;
          created_by?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
          base_version_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      schedule_entries: {
        Row: ScheduleEntryRow;
        Insert: {
          id?: string;
          version_id: string;
          kind: ScheduleEntryKind;
          class_id?: string | null;
          discipline_id?: string | null;
          teacher_id?: string | null;
          environment_id?: string | null;
          planning_category_id?: string | null;
          weekday: number;
          period: number;
          locked?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          version_id?: string;
          kind?: ScheduleEntryKind;
          class_id?: string | null;
          discipline_id?: string | null;
          teacher_id?: string | null;
          environment_id?: string | null;
          planning_category_id?: string | null;
          weekday?: number;
          period?: number;
          locked?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      save_teacher: {
        Args: { payload: Json };
        Returns: string;
      };
      save_class: {
        Args: { payload: Json };
        Returns: string;
      };
      save_availability: {
        Args: { payload: Json };
        Returns: string;
      };
      review_availability: {
        Args: { payload: Json };
        Returns: string;
      };
      save_environment: {
        Args: { payload: Json };
        Returns: string;
      };
      save_schedule_version: {
        Args: { payload: Json };
        Returns: string;
      };
      approve_schedule_version: {
        Args: { payload: Json };
        Returns: string;
      };
      duplicate_schedule_version: {
        Args: { payload: Json };
        Returns: string;
      };
      teacher_names: {
        Args: Record<string, never>;
        Returns: { id: string; full_name: string }[];
      };
      save_reservations: {
        Args: { payload: Json };
        Returns: number;
      };
    };
    Enums: {
      user_role: UserRole;
      profile_status: ProfileStatus;
      entity_status: EntityStatus;
      class_shift: ClassShift;
      availability_status: AvailabilityStatus;
      availability_kind: AvailabilityKind;
      schedule_version_status: ScheduleVersionStatus;
      schedule_entry_kind: ScheduleEntryKind;
      reservation_status: ReservationStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
