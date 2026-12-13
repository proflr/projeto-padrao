"""Motor de montagem de horários com OR-Tools CP-SAT.

O modelo trata como restrições obrigatórias:
- todas as aulas da grade de cada turma são distribuídas;
- uma turma recebe no máximo uma aula por período;
- um professor recebe no máximo uma atividade (aula ou planejamento) por período;
- professor nunca é alocado em período declarado indisponível;
- ambiente nunca recebe duas atividades simultâneas e disciplinas que exigem
  ambiente só usam espaços elegíveis e autorizados;
- a carga de regência cadastrada do professor nunca é ultrapassada;
- planejamento é contado separadamente e nunca entra na grade da turma.

Como objetivos (nunca em vez das restrições): atender preferências, reduzir
janelas vazias do professor, espalhar cada disciplina pelos dias e evitar aulas
consecutivas quando a disciplina não permite.
"""

from collections import defaultdict

from ortools.sat.python import cp_model

from horaria.models import (
    AvailabilitySlot,
    LessonAssignment,
    PlanningAssignment,
    SolveRequest,
    SolveResult,
)

Slot = tuple[int, int]


def _slot(slot) -> Slot:
    if isinstance(slot, AvailabilitySlot) or hasattr(slot, "weekday"):
        return (slot.weekday, slot.period)
    return (int(slot["weekday"]), int(slot["period"]))


def _status_name(status: cp_model.CpSolverStatus) -> str:
    if status == cp_model.OPTIMAL:
        return "optimal"
    if status == cp_model.FEASIBLE:
        return "feasible"
    if status == cp_model.INFEASIBLE:
        return "infeasible"
    return "unknown"


def solve(request: SolveRequest) -> SolveResult:
    days = sorted(set(request.days)) or [1, 2, 3, 4, 5]
    periods = request.periods_per_day
    slots: list[Slot] = [(day, period) for day in days for period in range(1, periods + 1)]
    slot_set = set(slots)

    teachers = {teacher.id: teacher for teacher in request.teachers}
    disciplines = {discipline.id: discipline for discipline in request.disciplines}
    environments = {environment.id: environment for environment in request.environments}

    unavailable: dict[str, set[Slot]] = {
        teacher.id: {
            _slot(slot)
            for slot in teacher.availability
            if slot.kind == "unavailable"
        }
        for teacher in request.teachers
    }
    preferred: dict[str, set[Slot]] = {
        teacher.id: {
            _slot(slot) for slot in teacher.availability if slot.kind == "preferred"
        }
        for teacher in request.teachers
    }
    blocked_environments: dict[str, set[Slot]] = {
        environment.id: {_slot(slot) for slot in environment.blocked}
        for environment in request.environments
    }

    diagnostics: list[str] = []

    def class_slots(class_input) -> list[Slot]:
        class_days = sorted(set(class_input.days)) or days
        class_periods = class_input.periods_per_day or periods
        return [
            (day, period)
            for day in class_days
            if day in days
            for period in range(1, min(class_periods, periods) + 1)
        ]

    # ---------------------------------------------------------------------
    # Conferências antes do modelo: explicam impossibilidades evidentes.
    # ---------------------------------------------------------------------
    demand: dict[str, int] = defaultdict(int)

    for class_input in request.classes:
        available = len(class_slots(class_input))
        required = sum(item.weekly_periods for item in class_input.disciplines)

        if required > available:
            diagnostics.append(
                f"A turma {class_input.name or class_input.id} precisa de "
                f"{required} períodos, mas a semana dela tem {available}."
            )

        for item in class_input.disciplines:
            if item.teacher_id:
                demand[item.teacher_id] += item.weekly_periods

            discipline = disciplines.get(item.discipline_id)
            name = discipline.name if discipline and discipline.name else item.discipline_id

            if not item.teacher_id:
                diagnostics.append(
                    f"A disciplina {name} da turma "
                    f"{class_input.name or class_input.id} está sem professor."
                )

            if discipline and discipline.requires_environment:
                eligible = [
                    environment
                    for environment in request.environments
                    if item.discipline_id in environment.discipline_ids
                    and class_input.id in environment.class_ids
                    and (
                        item.teacher_id is None
                        or item.teacher_id in environment.teacher_ids
                    )
                    and (
                        environment.capacity is None
                        or class_input.student_count is None
                        or class_input.student_count <= environment.capacity
                    )
                ]
                if not eligible:
                    diagnostics.append(
                        f"A disciplina {name} exige ambiente, mas nenhum "
                        "laboratório autorizado atende à turma e ao professor."
                    )

    for teacher in request.teachers:
        available_slots = slot_set - unavailable[teacher.id]
        needed = demand[teacher.id] + teacher.planning_periods
        if demand[teacher.id] > teacher.teaching_periods:
            diagnostics.append(
                f"O professor {teacher.name or teacher.id} tem "
                f"{demand[teacher.id]} períodos atribuídos em turmas, acima "
                f"dos {teacher.teaching_periods} cadastrados."
            )
        if needed > len(available_slots):
            diagnostics.append(
                f"O professor {teacher.name or teacher.id} precisa de "
                f"{needed} períodos, mas só tem {len(available_slots)} disponíveis."
            )

        allowed_planning: set[Slot] = set()
        for slot in available_slots:
            if not request.planning_categories:
                allowed_planning.add(slot)
                continue
            for category in request.planning_categories:
                if (
                    (
                        not category.allowed_weekdays
                        or slot[0] in category.allowed_weekdays
                    )
                    and (
                        not category.allowed_periods
                        or slot[1] in category.allowed_periods
                    )
                ):
                    allowed_planning.add(slot)
                    break

        if teacher.planning_periods > len(allowed_planning):
            diagnostics.append(
                f"O planejamento do professor {teacher.name or teacher.id} "
                f"precisa de {teacher.planning_periods} períodos, mas as regras "
                f"das categorias permitem apenas {len(allowed_planning)}."
            )

    # ---------------------------------------------------------------------
    # Modelo
    # ---------------------------------------------------------------------
    model = cp_model.CpModel()

    x: dict[tuple[str, str, Slot], cp_model.IntVar] = {}
    class_items: dict[str, list] = defaultdict(list)

    for class_input in request.classes:
        allowed_slots = class_slots(class_input)

        for item in class_input.disciplines:
            variables = []
            for slot in allowed_slots:
                if item.teacher_id and slot in unavailable.get(item.teacher_id, set()):
                    continue
                variable = model.new_bool_var(
                    f"x_{class_input.id}_{item.discipline_id}_{slot[0]}_{slot[1]}"
                )
                x[(class_input.id, item.discipline_id, slot)] = variable
                variables.append(variable)

            class_items[class_input.id].append(item)
            model.add(sum(variables) == item.weekly_periods)

        for slot in allowed_slots:
            simultaneous = [
                x[(class_input.id, item.discipline_id, slot)]
                for item in class_input.disciplines
                if (class_input.id, item.discipline_id, slot) in x
            ]
            model.add(sum(simultaneous) <= 1)

    # Ambientes exigidos
    y: dict[tuple[str, str, str, Slot], cp_model.IntVar] = {}

    for class_input in request.classes:
        for item in class_input.disciplines:
            discipline = disciplines.get(item.discipline_id)
            if not discipline or not discipline.requires_environment:
                continue

            eligible = [
                environment
                for environment in request.environments
                if item.discipline_id in environment.discipline_ids
                and class_input.id in environment.class_ids
                and (
                    item.teacher_id is None
                    or item.teacher_id in environment.teacher_ids
                )
                and (
                    environment.capacity is None
                    or class_input.student_count is None
                    or class_input.student_count <= environment.capacity
                )
            ]

            for (class_id, discipline_id, slot), variable in list(x.items()):
                if class_id != class_input.id or discipline_id != item.discipline_id:
                    continue

                choices = []
                for environment in eligible:
                    if slot in blocked_environments[environment.id]:
                        continue
                    env_var = model.new_bool_var(
                        f"y_{class_id}_{discipline_id}_{environment.id}_{slot[0]}_{slot[1]}"
                    )
                    y[(class_id, discipline_id, environment.id, slot)] = env_var
                    choices.append(env_var)

                model.add(sum(choices) == variable)

    # Ocupação dos ambientes
    environment_slots: dict[tuple[str, Slot], list] = defaultdict(list)
    for (_, _, environment_id, slot), variable in y.items():
        environment_slots[(environment_id, slot)].append(variable)

    for terms in environment_slots.values():
        model.add(sum(terms) <= 1)

    # Planejamento: variáveis por categoria permitida
    plan: dict[tuple[str, str | None, Slot], cp_model.IntVar] = {}
    plan_by_teacher: dict[str, list] = defaultdict(list)
    categories = request.planning_categories

    for teacher in request.teachers:
        if teacher.planning_periods <= 0:
            continue

        available_slots = slot_set - unavailable[teacher.id]

        if categories:
            for category in categories:
                for slot in available_slots:
                    if (
                        category.allowed_weekdays
                        and slot[0] not in category.allowed_weekdays
                    ):
                        continue
                    if (
                        category.allowed_periods
                        and slot[1] not in category.allowed_periods
                    ):
                        continue
                    variable = model.new_bool_var(
                        f"p_{teacher.id}_{category.id}_{slot[0]}_{slot[1]}"
                    )
                    plan[(teacher.id, category.id, slot)] = variable
                    plan_by_teacher[teacher.id].append(variable)
        else:
            for slot in available_slots:
                variable = model.new_bool_var(
                    f"p_{teacher.id}_none_{slot[0]}_{slot[1]}"
                )
                plan[(teacher.id, None, slot)] = variable
                plan_by_teacher[teacher.id].append(variable)

        model.add(sum(plan_by_teacher[teacher.id]) == teacher.planning_periods)

    # Ocupação do professor (aula + planejamento)
    teacher_lesson_terms: dict[tuple[str, Slot], list] = defaultdict(list)

    for (class_id, discipline_id, slot), variable in x.items():
        teacher_id = next(
            (
                item.teacher_id
                for item in class_items[class_id]
                if item.discipline_id == discipline_id
            ),
            None,
        )
        if teacher_id:
            teacher_lesson_terms[(teacher_id, slot)].append(variable)

    teacher_terms: dict[tuple[str, Slot], list] = defaultdict(list)
    for key, variables in teacher_lesson_terms.items():
        teacher_terms[key].extend(variables)
    for (teacher_id, _, slot), variable in plan.items():
        teacher_terms[(teacher_id, slot)].append(variable)

    for terms in teacher_terms.values():
        model.add(sum(terms) <= 1)

    # Carga máxima cadastrada (regência)
    for teacher in request.teachers:
        own = [
            variable
            for (teacher_id, _), variables in teacher_lesson_terms.items()
            if teacher_id == teacher.id
            for variable in variables
        ]
        if own:
            model.add(sum(own) <= teacher.teaching_periods)

    # Horários fixos (reorganização parcial / simulação)
    for fixed in request.fixed:
        slot = (fixed.weekday, fixed.period)

        if fixed.kind == "lesson" and fixed.class_id and fixed.discipline_id:
            variable = x.get((fixed.class_id, fixed.discipline_id, slot))
            if variable is None:
                diagnostics.append(
                    "Um horário marcado para preservar não é elegível na nova montagem."
                )
            else:
                model.add(variable == 1)

            if fixed.environment_id:
                env_variable = y.get(
                    (
                        fixed.class_id,
                        fixed.discipline_id,
                        fixed.environment_id,
                        slot,
                    )
                )
                if env_variable is not None:
                    model.add(env_variable == 1)
        elif fixed.kind == "planning" and fixed.teacher_id:
            matches = [
                variable
                for (teacher_id, category_id, plan_slot), variable in plan.items()
                if teacher_id == fixed.teacher_id
                and plan_slot == slot
                and (
                    fixed.planning_category_id is None
                    or category_id == fixed.planning_category_id
                )
            ]
            if matches:
                model.add(sum(matches) == 1)
            else:
                diagnostics.append(
                    "Um planejamento marcado para preservar não é elegível na nova montagem."
                )

    # ---------------------------------------------------------------------
    # Objetivos (somente depois das restrições obrigatórias)
    # ---------------------------------------------------------------------
    weights = {
        "preference": 3,
        "gap": 2,
        "spread": 2,
        "consecutive": 5,
        **request.weights,
    }

    # Preferências de período
    preference_vars = []
    for teacher in request.teachers:
        for slot in sorted(preferred[teacher.id] & slot_set):
            terms = teacher_terms.get((teacher.id, slot), [])
            if not terms:
                continue
            variable = model.new_bool_var(
                f"pref_{teacher.id}_{slot[0]}_{slot[1]}"
            )
            model.add(variable == sum(terms))
            preference_vars.append(variable)

    # Janelas vazias por professor/dia
    gap_vars = []
    for teacher in request.teachers:
        for day in days:
            busy = []
            for period in range(1, periods + 1):
                terms = teacher_terms.get((teacher.id, (day, period)), [])
                if terms:
                    busy_var = model.new_bool_var(
                        f"b_{teacher.id}_{day}_{period}"
                    )
                    model.add(busy_var == sum(terms))
                    busy.append(busy_var)

            if not busy:
                continue

            count = model.new_int_var(0, periods, f"cnt_{teacher.id}_{day}")
            model.add(count == sum(busy))

            first = model.new_int_var(1, periods, f"first_{teacher.id}_{day}")
            last = model.new_int_var(1, periods, f"last_{teacher.id}_{day}")
            model.add(first <= last)

            for period, busy_var in enumerate(busy, start=1):
                model.add(first <= period).only_enforce_if(busy_var)
                model.add(last >= period).only_enforce_if(busy_var)

            any_busy = model.new_bool_var(f"any_{teacher.id}_{day}")
            model.add(count >= 1).only_enforce_if(any_busy)
            model.add(count == 0).only_enforce_if(any_busy.Not())

            gap = model.new_int_var(0, periods, f"gap_{teacher.id}_{day}")
            model.add(gap == last - first - count + any_busy)
            gap_vars.append(gap)

    # Concentração da mesma disciplina no mesmo dia
    spread_vars = []
    for class_input in request.classes:
        class_days = sorted(set(class_input.days)) or days
        class_periods = class_input.periods_per_day or periods

        for item in class_input.disciplines:
            for day in class_days:
                lessons = [
                    x[(class_input.id, item.discipline_id, (day, period))]
                    for period in range(1, min(class_periods, periods) + 1)
                    if (class_input.id, item.discipline_id, (day, period)) in x
                ]
                if len(lessons) < 2:
                    continue
                excess = model.new_int_var(
                    0, periods, f"spread_{class_input.id}_{item.discipline_id}_{day}"
                )
                model.add(excess >= sum(lessons) - 1)
                spread_vars.append(excess)

    # Aulas consecutivas quando a disciplina não permite
    consecutive_vars = []
    for class_input in request.classes:
        class_days = sorted(set(class_input.days)) or days
        class_periods = class_input.periods_per_day or periods

        for item in class_input.disciplines:
            discipline = disciplines.get(item.discipline_id)
            if not discipline or discipline.allows_consecutive:
                continue

            for day in class_days:
                for period in range(1, min(class_periods, periods)):
                    current = x.get(
                        (class_input.id, item.discipline_id, (day, period))
                    )
                    following = x.get(
                        (class_input.id, item.discipline_id, (day, period + 1))
                    )
                    if current is None or following is None:
                        continue
                    both = model.new_bool_var(
                        f"cons_{class_input.id}_{item.discipline_id}_{day}_{period}"
                    )
                    model.add(both <= current)
                    model.add(both <= following)
                    model.add(both >= current + following - 1)
                    consecutive_vars.append(both)

    model.minimize(
        weights["gap"] * sum(gap_vars)
        + weights["spread"] * sum(spread_vars)
        + weights["consecutive"] * sum(consecutive_vars)
        - weights["preference"] * sum(preference_vars)
    )

    # ---------------------------------------------------------------------
    # Resolução
    # ---------------------------------------------------------------------
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = request.time_limit_seconds
    solver.parameters.random_seed = request.random_seed
    solver.parameters.num_search_workers = 8

    status = solver.solve(model)
    status_name = _status_name(status)

    lessons: list[LessonAssignment] = []
    planning: list[PlanningAssignment] = []

    if status_name in ("optimal", "feasible"):
        environment_by_lesson: dict[tuple[str, str, Slot], str] = {}
        for (class_id, discipline_id, environment_id, slot), variable in y.items():
            if solver.value(variable):
                environment_by_lesson[(class_id, discipline_id, slot)] = environment_id

        for (class_id, discipline_id, slot), variable in x.items():
            if not solver.value(variable):
                continue
            teacher_id = next(
                (
                    item.teacher_id
                    for item in class_items[class_id]
                    if item.discipline_id == discipline_id
                ),
                None,
            )
            lessons.append(
                LessonAssignment(
                    class_id=class_id,
                    discipline_id=discipline_id,
                    teacher_id=teacher_id,
                    environment_id=environment_by_lesson.get(
                        (class_id, discipline_id, slot)
                    ),
                    weekday=slot[0],
                    period=slot[1],
                )
            )

        for (teacher_id, category_id, slot), variable in plan.items():
            if solver.value(variable):
                planning.append(
                    PlanningAssignment(
                        teacher_id=teacher_id,
                        planning_category_id=category_id,
                        weekday=slot[0],
                        period=slot[1],
                    )
                )

        lessons.sort(
            key=lambda item: (
                item.class_id,
                item.weekday,
                item.period,
            )
        )
        planning.sort(
            key=lambda item: (
                item.teacher_id,
                item.weekday,
                item.period,
            )
        )

    required = sum(
        item.weekly_periods
        for class_input in request.classes
        for item in class_input.disciplines
    )
    planning_required = sum(
        teacher.planning_periods for teacher in request.teachers
    )
    preferences_met = (
        sum(solver.value(variable) for variable in preference_vars)
        if status_name in ("optimal", "feasible")
        else 0
    )

    if status_name == "infeasible":
        diagnostics.append(
            "Nenhuma grade válida atende a todas as restrições obrigatórias. "
            "Ajuste as pendências acima e tente novamente."
        )
    elif status_name == "unknown":
        diagnostics.append(
            "O tempo limite acabou antes de concluir. Aumente o tempo ou "
            "reduza a quantidade de turmas por montagem."
        )

    messages = {
        "optimal": "Grade válida encontrada com o melhor resultado possível.",
        "feasible": "Grade válida encontrada dentro do tempo disponível.",
        "infeasible": "Não foi possível montar uma grade válida.",
        "unknown": "A busca terminou sem confirmar uma grade.",
    }

    return SolveResult(
        status=status_name,
        message=messages[status_name],
        lessons=lessons,
        planning=planning,
        stats={
            "classes": len(request.classes),
            "teachers": len(request.teachers),
            "lessons_required": required,
            "lessons_assigned": len(lessons),
            "fill_percentage": (
                round(100 * len(lessons) / required) if required else 100
            ),
            "planning_required": planning_required,
            "planning_assigned": len(planning),
            "preferences_met": preferences_met,
            "preferences_total": len(preference_vars),
        },
        diagnostics=diagnostics,
        preferences_met=preferences_met,
        preferences_total=len(preference_vars),
    )
