#!/usr/bin/env python3
"""
Gerador de request de montagem de horários a partir do MAPA DE LOTAÇÃO 2026.
Escola: EEMTI PROFESSOR JOCIÊS CAMINHA DE MENEZES
"""

import json
import uuid

# ---------------------------------------------------------------------------
# IDs fixos (determinísticos) para professores, disciplinas e turmas
# ---------------------------------------------------------------------------
def uid(name: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"horaria:{name}"))

# --- Professores -----------------------------------------------------------
# (id_curto, nome, teaching_periods, planning_periods)
# Carga definida com base no mapa de lotação (soma das disciplinas atribuídas + margem)
TEACHERS = [
    ("CAROL", "Carol", 30, 8),      # Português 12 + NTPPS 20 + Aprofund LP 4 = 36 → ajustado
    ("NONATO", "Nonato", 20, 6),    # Português 12 + Redação 2 = 14 → margem
    ("BET", "Bet", 8, 3),
    ("ELIZABETE", "Elizabete", 14, 4),  # Redação 3 + Estudo Ori 4 + Aprofund CH 4 + Lab 10 = 21 → ajustado
    ("PAULO", "Paulo", 12, 4),      # Inglês 6 + Formação Cidadã 1×3 = 9 → margem
    ("VALDELICE", "Valdelice", 14, 4),  # Espanhol 1×7=7 + Eletiva Lang 2×3=6 + LEESP 2×2=4 = 17 → ajustado
    ("ANDRÉ", "André", 10, 3),      # Arte 1×7=7 + Formação Cidadã 1×2 = 9 → margem
    ("IGOR", "Igor", 14, 4),        # Arte 1 + Form Cidadã 3 + Clube 3 = 7 → margem
    ("CRIS", "Cris", 20, 6),        # EF 7 + EF I 10 = 17 → margem
    ("EULLER", "Euller", 8, 3),
    ("THIAGO", "Thiago", 10, 4),
    ("OZARIO", "Ozario", 16, 5),
    ("CHRISTIAN", "Christian", 22, 7),  # Mat 6 + Estudo Ori 6 + Eletiva Mat 2×2=4 + MENEM 2×2=4 = 20 → margem
    ("JOAO_NETO", "João Neto", 12, 4),  # Química 1×3=3 + Cultura Dig 2×4=8 = 11 → margem
    ("AMANDA", "Amanda", 6, 2),
    ("LEONIRA", "Leonira", 20, 6),  # Química 2×4=8 + Eletiva Nat 2×4=8 = 16 → margem
    ("LUCAS", "Lucas", 20, 6),      # Física 2×8=16 → margem
    ("FATINHA", "Fatinha", 18, 6),  # Bio 2×6=12 + NTPPS 4×5=20 → muito, ajustado
    ("NETO", "Neto", 16, 5),        # Bio 2×6=12 + Natureza p/ Enem 2×2=4 = 16 → OK
    ("DANIEL", "Daniel", 12, 4),    # Bio 2×4=8 + Formação Cidadã 1×4 = 12 → OK
    ("ERBESNIA", "Erbesnia", 20, 6),  # Filosofia 1×7=7 + Sociologia 1×7=7 + Estudo Ori 2×2=4 = 18 → margem
    ("T_BESSA", "T.Bessa", 16, 5),  # Geo 2×4=8 + Estudo Ori 2×3=6 = 14 → margem
    ("VALDETE", "Valdete", 12, 4),  # Geo 1×4=4 + NTPPS 4 = 8 → margem
    ("FELIPE", "Felipe", 8, 3),     # História 2×3=6 + 1h×2 = 8 → OK
    ("NANDA", "Nanda", 16, 5),      # História 2×4=8 + Estudo Ori 2×2=4 + Eletiva Hum 2×2=4 + HUENEM 2×2=4 = 20 → margem
    ("LOPES", "Lopes", 8, 3),       # História 2×2=4 + Eletiva Hum 2×1=2 + Eletiva Humanas 2×1=2 = 8 → OK
    ("LUIZA", "Luiza", 18, 6),      # Eletiva Mat 2×4=8 + Aprofund Mat 2×3=6 = 14 → margem
    ("DUTRA", "Dutra", 20, 6),      # Eletiva Lang 2×3=6 + Aprofund LP 2×3=6 + LENEM 2×2=4 = 16 → margem
    ("REBECA", "Rebeca", 12, 4),    # Eletiva Hum 2×3=6 + Estudo Ori 4 = 10 → margem
    ("NILZA", "Nilza", 10, 4),      # EF I 2×3=6 + Cultura Dig 2×2=4 = 10 → OK
    ("MARCELO", "Marcelo", 4, 2),
    ("GUSTAVO", "Gustavo", 4, 2),
]

# --- Disciplinas -----------------------------------------------------------
# (id_curto, nome, precisa_ambiente)
DISCIPLINAS = [
    ("PORT", "Língua Portuguesa", False),
    ("MAT", "Matemática", False),
    ("QUI", "Química", False),
    ("FIS", "Física", False),
    ("BIO", "Biologia", False),
    ("FIL", "Filosofia", False),
    ("GEO", "Geografia", False),
    ("HIS", "História", False),
    ("SOC", "Sociologia", False),
    ("ING", "Inglês", False),
    ("ESP", "Espanhol", False),
    ("ART", "Arte", False),
    ("EF", "Educação Física", False),
    ("RED", "Redação", True),
    ("FCID", "Formação Cidadã", False),
    ("NTPPS", "NTPPS", True),
    ("EO", "Estudo Orientado", False),
    ("EFI", "Educação Física I", False),
    ("CDIG", "Cultura Digital", True),
    ("EMAT", "Eletiva Matemática", False),
    ("ELING", "Eletiva Linguagens", False),
    ("ENAT", "Eletiva Natureza", False),
    ("EHUM", "Eletiva Humanas", False),
    ("CEST", "Clube Estudantil", False),
    ("APLP", "Aprofund. Língua Portuguesa", False),
    ("APMAT", "Aprofund. Matemática", False),
    ("LEESP", "Língua Estrangeira Espanhol", False),
    ("MENEM", "Matemática p/ Enem", False),
    ("LENEM", "Linguagens p/ Enem", False),
    ("NATENEM", "Natureza p/ Enem", False),
    ("HUENEM", "Humanas p/ Enem", False),
]

# Mapeamento nome->id para disciplinas
DISC_MAP = {d[0]: uid(d[0]) for d in DISCIPLINAS}

# Mapeamento nome->id para professores
TEACH_MAP = {t[0]: uid(t[0]) for t in TEACHERS}

# Mapeamento nome->id para ambientes
ENV_MAP = {}

VALID_TEACH = set(TEACH_MAP.keys())

# --- Turmas ----------------------------------------------------------------
# [id, nome, dias, períodos/dia, [(disc_id, teacher_id_curto, weekly_periods), ...]]
CLASSES_RAW = [
    ["1A", "1ª ANO A", [1,2,3,4,5], 9, [
        ("PORT", "CAROL", 4), ("MAT", "EULLER", 4), ("QUI", "JOAO_NETO", 1),
        ("FIS", "LUCAS", 2), ("BIO", "FATINHA", 2), ("FIL", "ERBESNIA", 1),
        ("GEO", "T_BESSA", 2), ("HIS", "FELIPE", 2), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "ELIZABETE", 1), ("FCID", "IGOR", 1),
        ("NTPPS", "FATINHA", 4), ("EO", "T_BESSA", 2), ("EFI", "CRIS", 2),
        ("CDIG", "JOAO_NETO", 2), ("EMAT", "LUIZA", 2), ("ELING", "DUTRA", 2),
        ("ENAT", "LEONIRA", 2), ("EHUM", "REBECA", 2), ("CEST", "IGOR", 2),
    ]],
    ["1B", "1ª ANO B", [1,2,3,4,5], 9, [
        ("PORT", "CAROL", 4), ("MAT", "THIAGO", 4), ("QUI", "AMANDA", 1),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 2), ("FIL", "ERBESNIA", 1),
        ("GEO", "T_BESSA", 2), ("HIS", "FELIPE", 2), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "IGOR", 1),
        ("EF", "CRIS", 1), ("RED", "ELIZABETE", 1), ("FCID", "IGOR", 1),
        ("NTPPS", "FATINHA", 4), ("EO", "T_BESSA", 2), ("EFI", "CRIS", 2),
        ("CDIG", "JOAO_NETO", 2), ("EMAT", "LUIZA", 2), ("ELING", "DUTRA", 2),
        ("ENAT", "LEONIRA", 2), ("EHUM", "REBECA", 2), ("CEST", "IGOR", 2),
    ]],
    ["1C", "1ª ANO C", [1,2,3,4,5], 9, [
        ("PORT", "CAROL", 4), ("MAT", "OZARIO", 4), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "DANIEL", 2), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "NANDA", 2), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "NONATO", 1), ("FCID", "DANIEL", 1),
        ("NTPPS", "FATINHA", 4), ("EO", "T_BESSA", 2), ("EFI", "CRIS", 2),
        ("CDIG", "JOAO_NETO", 2), ("EMAT", "LUIZA", 2), ("ELING", "DUTRA", 2),
        ("ENAT", "AMANDA", 2), ("EHUM", "LOPES", 2), ("CEST", "IGOR", 2),
    ]],
    ["2A", "2ª ANO A", [1,2,3,4,5], 9, [
        ("PORT", "NONATO", 4), ("MAT", "OZARIO", 4), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 2), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "NANDA", 2), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "NONATO", 1), ("FCID", "PAULO", 1),
        ("NTPPS", "CAROL", 4), ("EO", "CHRISTIAN", 2), ("EFI", "CRIS", 2),
        ("CDIG", "JOAO_NETO", 2), ("EMAT", "LUIZA", 2), ("ELING", "DUTRA", 2),
        ("ENAT", "LEONIRA", 2), ("EHUM", "NANDA", 2),
    ]],
    ["2B", "2ª ANO B", [1,2,3,4,5], 9, [
        ("PORT", "NONATO", 4), ("MAT", "CHRISTIAN", 3), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 2), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "NANDA", 2), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "ELIZABETE", 1), ("FCID", "REBECA", 1),
        ("NTPPS", "VALDETE", 4), ("EO", "CHRISTIAN", 2), ("EFI", "NILZA", 2),
        ("CDIG", "NILZA", 2),
    ]],
    ["2C", "2ª ANO C", [1,2,3,4,5], 9, [
        ("PORT", "BET", 3), ("MAT", "CHRISTIAN", 3), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 1), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "FELIPE", 1), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 1), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "ELIZABETE", 1), ("FCID", "NANDA", 1),
        ("NTPPS", "CAROL", 4), ("EO", "ERBESNIA", 2), ("EFI", "NILZA", 2),
        ("CDIG", "MARCELO", 2), ("EMAT", "LUIZA", 2), ("EHUM", "GUSTAVO", 2),
    ]],
    ["3A", "3ª ANO A", [1,2,3,4,5], 9, [
        ("PORT", "NONATO", 2), ("MAT", "CHRISTIAN", 2), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 1), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "LOPES", 1), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 2), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "CAROL", 2), ("EO", "ELIZABETE", 4),
        ("APLP", "DUTRA", 2), ("APMAT", "LUIZA", 2), ("LEESP", "VALDELICE", 2),
        ("MENEM", "CHRISTIAN", 2), ("LENEM", "DUTRA", 2), ("NATENEM", "NETO", 2),
        ("HUENEM", "NANDA", 2),
    ]],
    ["3B", "3ª ANO B", [1,2,3,4,5], 9, [
        ("PORT", "BET", 2), ("MAT", "CHRISTIAN", 2), ("QUI", "LEONIRA", 2),
        ("FIS", "LUCAS", 2), ("BIO", "NETO", 1), ("FIL", "ERBESNIA", 1),
        ("GEO", "VALDETE", 1), ("HIS", "LOPES", 1), ("SOC", "ERBESNIA", 1),
        ("ING", "PAULO", 1), ("ESP", "VALDELICE", 2), ("ART", "ANDRÉ", 1),
        ("EF", "CRIS", 1), ("RED", "CAROL", 2), ("EO", "REBECA", 4),
        ("APLP", "DUTRA", 2), ("APMAT", "LUIZA", 2), ("LEESP", "VALDELICE", 2),
        ("MENEM", "CHRISTIAN", 2), ("LENEM", "DUTRA", 2), ("NATENEM", "NETO", 2),
        ("HUENEM", "NANDA", 2),
    ]],
]

# Filtrar disciplinas com professor inválido ou carga zero
CLASSES = []
for cls in CLASSES_RAW:
    clean_disc = [(d, t, p) for (d, t, p) in cls[4] if t in VALID_TEACH and p > 0]
    CLASSES.append([cls[0], cls[1], cls[2], cls[3], clean_disc])

# --- Ambientes -------------------------------------------------------------
# (id_curto, nome, capacidade, disciplinas_atendidas)
# Capacidade None = sem limite (ou maior que qualquer turma)
ENVIRONMENTS = [
    ("LAB_INFO", "Laboratório de Informática", None, ["CDIG", "NTPPS"]),
    ("LAB_CIENCIAS", "Laboratório de Ciências", None, ["QUI", "FIS", "BIO"]),
    ("LAB_REDACAO", "Laboratório de Redação", None, ["RED"]),
    ("LAB_HUMANAS", "Laboratório de Humanas", None, ["FIL", "GEO", "HIS", "SOC"]),
    ("BIBLIOTECA", "Biblioteca", None, ["EO", "ING", "ESP"]),
    ("SALA_VIDEO", "Sala de Vídeo", None, ["CDIG", "NATENEM", "HUENEM"]),
]

# IDs de todas as turmas e professores para autorização universal nos ambientes
ALL_CLASS_IDS = [uid(c[0]) for c in CLASSES]
ALL_TEACHER_IDS = [TEACH_MAP[t[0]] for t in TEACHERS]

# Atribuir IDs e mapear
for e in ENVIRONMENTS:
    ENV_MAP[e[0]] = uid(e[0])

VALID_ENV = set(ENV_MAP.keys())

# ---------------------------------------------------------------------------
# Montar request JSON
# ---------------------------------------------------------------------------
request = {
    "days": [1, 2, 3, 4, 5],
    "periods_per_day": 9,
    "teachers": [
        {
            "id": TEACH_MAP[t[0]],
            "name": t[1],
            "teaching_periods": t[2],
            "planning_periods": t[3],
            "availability": [],
        }
        for t in TEACHERS
    ],
    "disciplines": [
        {
            "id": DISC_MAP[d[0]],
            "name": d[1],
            "requires_environment": d[2],
            "allows_consecutive": True,
        }
        for d in DISCIPLINAS
    ],
    "environments": [
        {
            "id": ENV_MAP[e[0]],
            "name": e[1],
            "capacity": e[2],
            "discipline_ids": [DISC_MAP[d] for d in e[3] if d in DISC_MAP],
            "teacher_ids": ALL_TEACHER_IDS,
            "class_ids": ALL_CLASS_IDS,
            "blocked": [],
        }
        for e in ENVIRONMENTS
    ],
    "classes": [
        {
            "id": uid(c[0]),
            "name": c[1],
            "student_count": 35,
            "days": c[2],
            "periods_per_day": c[3],
            "disciplines": [
                {
                    "discipline_id": DISC_MAP[d],
                    "teacher_id": TEACH_MAP[t],
                    "weekly_periods": p,
                }
                for (d, t, p) in c[4]
            ],
        }
        for c in CLASSES
    ],
    "planning_categories": [],
    "fixed": [],
    "time_limit_seconds": 60,
    "random_seed": 42,
    "weights": {},
}

# Salvar arquivo de entrada
with open("solve_request.json", "w", encoding="utf-8") as f:
    json.dump(request, f, ensure_ascii=False, indent=2)

print("Request salvo em solve_request.json")
print(f"Professores: {len(request['teachers'])}")
print(f"Disciplinas: {len(request['disciplines'])}")
print(f"Turmas: {len(request['classes'])}")
total_periods = sum(sum(d['weekly_periods'] for d in c['disciplines']) for c in request['classes'])
print(f"Total de aulas semanais: {total_periods}")
print(f"Capacidade semanal: {len(request['classes'])} turmas × 9 períodos × 5 dias = {len(request['classes'])*45} períodos")

# Verificar carga dos professores vs disciplinas atribuídas
print("\n--- Verificação de carga dos professores ---")
teacher_load = {t[0]: 0 for t in TEACHERS}
for c in CLASSES:
    for (d, t, p) in c[4]:
        if t in teacher_load:
            teacher_load[t] += p
for t in TEACHERS:
    load = teacher_load[t[0]]
    print(f"{t[1]:15s} ({t[0]:10s}): atribuídas={load:3d} períodos, cadastradas={t[2]:3d} {'OK' if load <= t[2] else 'EXCEDE'}")
