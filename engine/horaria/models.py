"""Modelos de entrada e saída do motor de montagem de horários.

Os identificadores são os mesmos do banco (uuid em texto), para que a resposta
possa ser gravada diretamente em `schedule_entries`.
"""

from typing import Literal

from pydantic import BaseModel, Field


class Slot(BaseModel):
    weekday: int = Field(ge=1, le=7)
    period: int = Field(ge=1, le=20)


class AvailabilitySlot(Slot):
    kind: Literal["preferred", "unavailable"]


class TeacherInput(BaseModel):
    id: str
    name: str
    teaching_periods: int = Field(default=0, ge=0)
    planning_periods: int = Field(default=0, ge=0)
    availability: list[AvailabilitySlot] = Field(default_factory=list)


class DisciplineInput(BaseModel):
    id: str
    name: str = ""
    requires_environment: bool = False
    allows_consecutive: bool = True


class ClassDisciplineInput(BaseModel):
    discipline_id: str
    teacher_id: str | None = None
    weekly_periods: int = Field(gt=0)


class ClassInput(BaseModel):
    id: str
    name: str = ""
    student_count: int | None = None
    days: list[int] = Field(default_factory=list)
    periods_per_day: int | None = None
    disciplines: list[ClassDisciplineInput] = Field(default_factory=list)


class EnvironmentInput(BaseModel):
    id: str
    name: str = ""
    capacity: int | None = None
    discipline_ids: list[str] = Field(default_factory=list)
    teacher_ids: list[str] = Field(default_factory=list)
    class_ids: list[str] = Field(default_factory=list)
    blocked: list[Slot] = Field(default_factory=list)


class PlanningCategoryInput(BaseModel):
    id: str
    key: str = ""
    requires_presence: bool = True
    allowed_weekdays: list[int] = Field(default_factory=list)
    allowed_periods: list[int] = Field(default_factory=list)


class FixedAssignment(BaseModel):
    kind: Literal["lesson", "planning"]
    class_id: str | None = None
    discipline_id: str | None = None
    teacher_id: str | None = None
    environment_id: str | None = None
    planning_category_id: str | None = None
    weekday: int
    period: int


class SolveRequest(BaseModel):
    days: list[int] = Field(default_factory=lambda: [1, 2, 3, 4, 5])
    periods_per_day: int = Field(default=9, ge=1, le=20)
    teachers: list[TeacherInput] = Field(default_factory=list)
    disciplines: list[DisciplineInput] = Field(default_factory=list)
    classes: list[ClassInput] = Field(default_factory=list)
    environments: list[EnvironmentInput] = Field(default_factory=list)
    planning_categories: list[PlanningCategoryInput] = Field(
        default_factory=list
    )
    fixed: list[FixedAssignment] = Field(default_factory=list)
    time_limit_seconds: float = Field(default=30, gt=0, le=600)
    random_seed: int = 42
    weights: dict[str, int] = Field(default_factory=dict)


class LessonAssignment(BaseModel):
    class_id: str
    discipline_id: str
    teacher_id: str | None = None
    environment_id: str | None = None
    weekday: int
    period: int


class PlanningAssignment(BaseModel):
    teacher_id: str
    planning_category_id: str | None = None
    weekday: int
    period: int


class SolveResult(BaseModel):
    status: Literal["optimal", "feasible", "infeasible", "unknown"]
    message: str
    lessons: list[LessonAssignment] = Field(default_factory=list)
    planning: list[PlanningAssignment] = Field(default_factory=list)
    stats: dict[str, int | float] = Field(default_factory=dict)
    diagnostics: list[str] = Field(default_factory=list)
    preferences_met: int = 0
    preferences_total: int = 0
