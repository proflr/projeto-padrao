#!/usr/bin/env python3
"""Gera relatório da grade montada a partir do solve_result.json."""

import json
from collections import defaultdict

with open("solve_result.json", "r", encoding="utf-8") as f:
    result = json.load(f)

# Carregar nomes
with open("solve_request.json", "r", encoding="utf-8") as f:
    req = json.load(f)

teach_names = {t["id"]: t["name"] for t in req["teachers"]}
disc_names = {d["id"]: d["name"] for d in req["disciplines"]}
class_names = {c["id"]: c["name"] for c in req["classes"]}

# Organizar aulas por turma
by_class = defaultdict(list)
for lesson in result["lessons"]:
    by_class[lesson["class_id"]].append(lesson)

WEEKDAYS = {1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex"}

print("=" * 80)
print("HORÁRIO MONTADO - EEMTI PROFESSOR JOCIÊS CAMINHA DE MENEZES")
print(f"Status: {result['status']} | Aulas: {len(result['lessons'])} | Planejamentos: {len(result['planning'])}")
print("=" * 80)

for cls in req["classes"]:
    class_id = cls["id"]
    lessons = sorted(by_class.get(class_id, []), key=lambda l: (l["weekday"], l["period"]))
    
    print(f"\n{'='*80}")
    print(f"TURMA: {cls['name']}")
    print(f"{'='*80}")
    
    # Header da grade
    header = "Período | " + " | ".join(f"{WEEKDAYS[d]:^12}" for d in [1,2,3,4,5])
    print(header)
    print("-" * len(header))
    
    for period in range(1, 10):
        row = f"{period:7d} | "
        cells = []
        for day in [1, 2, 3, 4, 5]:
            lesson = next((l for l in lessons if l["weekday"] == day and l["period"] == period), None)
            if lesson:
                disc = disc_names.get(lesson["discipline_id"], lesson["discipline_id"][:8])
                teach = teach_names.get(lesson["teacher_id"], "—")
                cells.append(f"{disc[:8]:^12}")
            else:
                cells.append(f"{'':^12}")
        row += " | ".join(cells)
        print(row)

print("\n" + "=" * 80)
print("RESUMO DE CARGA HORÁRIA POR PROFESSOR")
print("=" * 80)

teacher_load = defaultdict(int)
for lesson in result["lessons"]:
    teacher_load[lesson["teacher_id"]] += 1

for t in req["teachers"]:
    load = teacher_load.get(t["id"], 0)
    print(f"{t['name']:20s}: {load:3d} períodos (cadastrado: {t['teaching_periods']})")

print(f"\nTotal de aulas alocadas: {len(result['lessons'])}")
print(f"Total de planejamentos: {len(result['planning'])}")
