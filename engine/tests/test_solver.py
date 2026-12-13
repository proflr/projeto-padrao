from fastapi.testclient import TestClient

from horaria.main import app
from horaria.models import SolveRequest
from horaria.solver import solve


def request(**overrides) -> SolveRequest:
    data = {
        "days": [1, 2, 3],
        "periods_per_day": 3,
        "teachers": [
            {
                "id": "t1",
                "name": "Ana",
                "teaching_periods": 9,
                "planning_periods": 0,
            }
        ],
        "disciplines": [{"id": "d1", "name": "Matemática"}],
        "classes": [
            {
                "id": "c1",
                "name": "1º Ano",
                "disciplines": [
                    {
                        "discipline_id": "d1",
                        "teacher_id": "t1",
                        "weekly_periods": 3,
                    }
                ],
            }
        ],
    }
    data.update(overrides)
    return SolveRequest(**data)


def keys(lessons):
    return [(lesson.class_id, lesson.weekday, lesson.period) for lesson in lessons]


def test_monta_todas_as_aulas_sem_conflito():
    result = solve(request())

    assert result.status in ("optimal", "feasible")
    assert len(result.lessons) == 3
    assert len(set(keys(result.lessons))) == 3
    assert len({(l.teacher_id, l.weekday, l.period) for l in result.lessons}) == 3
    assert result.stats["lessons_required"] == 3
    assert result.stats["fill_percentage"] == 100


def test_duas_turmas_nao_usam_o_mesmo_professor_no_mesmo_periodo():
    result = solve(
        request(
            classes=[
                {
                    "id": "c1",
                    "name": "1º Ano",
                    "disciplines": [
                        {
                            "discipline_id": "d1",
                            "teacher_id": "t1",
                            "weekly_periods": 2,
                        }
                    ],
                },
                {
                    "id": "c2",
                    "name": "2º Ano",
                    "disciplines": [
                        {
                            "discipline_id": "d1",
                            "teacher_id": "t1",
                            "weekly_periods": 2,
                        }
                    ],
                },
            ]
        )
    )

    assert result.status in ("optimal", "feasible")
    assert len(result.lessons) == 4
    assert len({(l.teacher_id, l.weekday, l.period) for l in result.lessons}) == 4
    assert len({(l.class_id, l.weekday, l.period) for l in result.lessons}) == 4


def test_relata_impossibilidade_quando_indisponibilidade_excede_a_carga():
    result = solve(
        request(
            teachers=[
                {
                    "id": "t1",
                    "name": "Ana",
                    "teaching_periods": 9,
                    "planning_periods": 0,
                    "availability": [
                        {"weekday": day, "period": period, "kind": "unavailable"}
                        for day in (1, 2, 3)
                        for period in (1, 2, 3)
                        if (day, period) != (1, 1) and (day, period) != (1, 2)
                    ],
                }
            ]
        )
    )

    assert result.status == "infeasible"
    assert result.lessons == []
    assert any("períodos" in message for message in result.diagnostics)


def test_relata_carga_cadastrada_menor_que_a_grade():
    result = solve(
        request(
            teachers=[
                {
                    "id": "t1",
                    "name": "Ana",
                    "teaching_periods": 2,
                    "planning_periods": 0,
                }
            ]
        )
    )

    assert result.status == "infeasible"
    assert any("acima" in message for message in result.diagnostics)


def test_disciplina_com_ambiente_exige_laboratorio_autorizado():
    result = solve(
        request(
            disciplines=[
                {"id": "d1", "name": "Ciências", "requires_environment": True}
            ],
            environments=[
                {
                    "id": "e1",
                    "name": "Laboratório de Ciências",
                    "capacity": 40,
                    "discipline_ids": ["d1"],
                    "teacher_ids": ["t1"],
                    "class_ids": ["c1"],
                }
            ],
            classes=[
                {
                    "id": "c1",
                    "name": "1º Ano",
                    "student_count": 20,
                    "disciplines": [
                        {
                            "discipline_id": "d1",
                            "teacher_id": "t1",
                            "weekly_periods": 2,
                        }
                    ],
                }
            ],
        )
    )

    assert result.status in ("optimal", "feasible")
    assert len(result.lessons) == 2
    assert all(lesson.environment_id == "e1" for lesson in result.lessons)
    assert len({(l.environment_id, l.weekday, l.period) for l in result.lessons}) == 2


def test_sem_ambiente_autorizado_a_montagem_e_impossivel():
    result = solve(
        request(
            disciplines=[
                {"id": "d1", "name": "Ciências", "requires_environment": True}
            ],
            environments=[],
        )
    )

    assert result.status == "infeasible"
    assert any("exige ambiente" in message for message in result.diagnostics)


def test_relata_planejamento_sem_periodos_permitidos_suficientes():
    result = solve(
        request(
            teachers=[
                {
                    "id": "t1",
                    "name": "Ana",
                    "teaching_periods": 9,
                    "planning_periods": 2,
                }
            ],
            planning_categories=[
                {
                    "id": "p1",
                    "key": "presencial",
                    "requires_presence": True,
                    "allowed_weekdays": [2],
                    "allowed_periods": [1],
                }
            ],
        )
    )

    assert result.status == "infeasible"
    assert any("planejamento" in message.lower() for message in result.diagnostics)


def test_planejamento_ocupa_o_professor_e_respeita_as_regras():
    result = solve(
        request(
            teachers=[
                {
                    "id": "t1",
                    "name": "Ana",
                    "teaching_periods": 9,
                    "planning_periods": 2,
                }
            ],
            planning_categories=[
                {
                    "id": "p1",
                    "key": "presencial",
                    "requires_presence": True,
                    "allowed_weekdays": [2],
                    "allowed_periods": [1, 2],
                }
            ],
        )
    )

    assert result.status in ("optimal", "feasible")
    assert len(result.planning) == 2
    assert all(item.weekday == 2 for item in result.planning)
    assert all(item.period in (1, 2) for item in result.planning)

    occupied = [
        (item.teacher_id, item.weekday, item.period)
        for item in result.planning
    ] + [(l.teacher_id, l.weekday, l.period) for l in result.lessons]
    assert len(occupied) == len(set(occupied))


def test_api_expõe_saude_e_resolucao():
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    response = client.post("/solve", json=request().model_dump())
    assert response.status_code == 200
    assert response.json()["status"] in ("optimal", "feasible")
    assert len(response.json()["lessons"]) == 3
