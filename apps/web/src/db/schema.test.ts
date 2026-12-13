import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const TEACHER_ID = "22222222-2222-4222-8222-222222222222";

const migrationsDir = path.resolve(
  process.cwd(),
  "..",
  "..",
  "supabase",
  "migrations",
);

const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

function migration(name: string) {
  return readFileSync(path.join(migrationsDir, name), "utf8");
}

/**
 * Harness mínimo do Supabase: schema auth, auth.uid() e papéis do PostgREST.
 * Assim as migrações reais são executadas em um PostgreSQL de verdade (WASM).
 */
const SUPABASE_STUB = `
  create schema if not exists auth;

  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );

  create or replace function auth.uid()
  returns uuid
  language sql
  stable
  as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;

  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`;

let db: PGlite;

async function runAs<T = Record<string, unknown>>(
  userId: string,
  sql: string,
  params?: unknown[],
) {
  await db.exec(`
    select set_config('request.jwt.claim.sub', '${userId}', false);
    set role authenticated;
  `);

  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec(`
      reset role;
      select set_config('request.jwt.claim.sub', '', false);
    `);
  }
}

async function countAs(userId: string, table: string) {
  const result = await runAs(
    userId,
    `select count(*)::int as total from public.${table}`,
  );
  const row = result.rows[0] as { total: number };
  return row.total;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);

  for (const file of migrationFiles) {
    await db.exec(migration(file));
  }

  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ADMIN_ID}', 'admin@escola.com', '{"full_name":"Admin da Escola"}'::jsonb),
      ('${TEACHER_ID}', 'professor@escola.com', '{"full_name":"Professor Teste"}'::jsonb);
  `);
});

afterAll(async () => {
  await db.close();
});

describe("migrações do Supabase", () => {
  it("aplica as migrações e cria a configuração inicial", async () => {
    const settings = await db.query<{
      school_name: string;
      lesson_minutes: number;
      days_per_week: number;
      periods_per_day: number;
      active_weekdays: number[];
    }>("select * from public.school_settings where id = 1");

    expect(settings.rows).toHaveLength(1);
    expect(settings.rows[0].lesson_minutes).toBe(50);
    expect(settings.rows[0].days_per_week).toBe(5);
    expect(settings.rows[0].periods_per_day).toBe(9);
    expect(settings.rows[0].active_weekdays).toEqual([1, 2, 3, 4, 5]);
    expect(
      settings.rows[0].days_per_week * settings.rows[0].periods_per_day,
    ).toBe(45);
  });

  it("cria perfis automaticamente ao inserir usuários no Auth", async () => {
    const profiles = await db.query<{ id: string; role: string; full_name: string }>(
      "select id, role, full_name from public.profiles order by email",
    );

    expect(profiles.rows).toHaveLength(2);
    expect(profiles.rows.every((row) => row.role === "teacher")).toBe(true);
    expect(profiles.rows[0].full_name).toBe("Admin da Escola");
    expect(profiles.rows[1].full_name).toBe("Professor Teste");
  });

  it("professor lê apenas o próprio perfil", async () => {
    expect(await countAs(TEACHER_ID, "profiles")).toBe(1);

    const rows = await runAs(
      TEACHER_ID,
      "select id from public.profiles",
    );
    expect((rows.rows[0] as { id: string }).id).toBe(TEACHER_ID);
  });

  it("professor não consegue se promover a administrador", async () => {
    await expect(
      runAs(
        TEACHER_ID,
        `update public.profiles set role = 'admin' where id = '${TEACHER_ID}'`,
      ),
    ).rejects.toThrow(/Somente administradores/);
  });

  it("professor pode atualizar o próprio nome", async () => {
    await runAs(
      TEACHER_ID,
      `update public.profiles set full_name = 'Professor Atualizado' where id = '${TEACHER_ID}'`,
    );

    const rows = await db.query<{ full_name: string }>(
      "select full_name from public.profiles where id = $1",
      [TEACHER_ID],
    );
    expect(rows.rows[0].full_name).toBe("Professor Atualizado");
  });

  it("professor não altera a configuração institucional", async () => {
    await runAs(
      TEACHER_ID,
      "update public.school_settings set school_name = 'Invadida' where id = 1",
    );

    const rows = await db.query<{ school_name: string }>(
      "select school_name from public.school_settings where id = 1",
    );
    expect(rows.rows[0].school_name).not.toBe("Invadida");
  });

  it("professor não lê a trilha de auditoria", async () => {
    expect(await countAs(TEACHER_ID, "audit_log")).toBe(0);
  });

  it("administrador vê todos os perfis e registra auditoria", async () => {
    await db.exec(
      `update public.profiles set role = 'admin' where id = '${ADMIN_ID}'`,
    );

    expect(await countAs(ADMIN_ID, "profiles")).toBe(2);

    await runAs(
      ADMIN_ID,
      "insert into public.audit_log (actor_id, action, entity) values ($1, 'test.action', 'profiles')",
      [ADMIN_ID],
    );

    const audit = await runAs(ADMIN_ID, "select actor_id from public.audit_log");
    expect(audit.rows).toHaveLength(1);
    expect((audit.rows[0] as { actor_id: string }).actor_id).toBe(ADMIN_ID);
  });

  it("coordenação lê perfis, mas não altera acessos de terceiros", async () => {
    await db.exec(
      `update public.profiles set role = 'coordination' where id = '${TEACHER_ID}'`,
    );

    expect(await countAs(TEACHER_ID, "profiles")).toBe(2);

    await runAs(
      TEACHER_ID,
      `update public.profiles set status = 'inactive' where id = '${ADMIN_ID}'`,
    );

    const rows = await db.query<{ status: string }>(
      `select status from public.profiles where id = '${ADMIN_ID}'`,
    );
    expect(rows.rows[0].status).toBe("active");

    await db.exec(
      `update public.profiles set role = 'teacher' where id = '${TEACHER_ID}'`,
    );
  });

  it("não permite remover o último administrador ativo", async () => {
    await expect(
      db.exec(
        `update public.profiles set role = 'teacher' where id = '${ADMIN_ID}'`,
      ),
    ).rejects.toThrow(/último administrador/);

    await expect(
      db.exec(
        `update public.profiles set status = 'inactive' where id = '${ADMIN_ID}'`,
      ),
    ).rejects.toThrow(/último administrador/);
  });

  it("impede alterar ou apagar a auditoria, mesmo para administrador", async () => {
    await expect(
      runAs(ADMIN_ID, "update public.audit_log set action = 'adulterado'"),
    ).rejects.toThrow(/permission denied/);

    await expect(
      runAs(ADMIN_ID, "delete from public.audit_log"),
    ).rejects.toThrow(/permission denied/);

    const rows = await db.query<{ action: string }>(
      "select action from public.audit_log",
    );
    expect(rows.rows[0].action).toBe("test.action");
  });

  it("nega acesso às tabelas para o papel anônimo", async () => {
    await db.exec("set role anon");

    try {
      await expect(db.query("select * from public.profiles")).rejects.toThrow(
        /permission denied/,
      );
      await expect(
        db.query("select * from public.school_settings"),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });

  it("não permite excluir perfis, apenas desativar", async () => {
    await expect(
      runAs(ADMIN_ID, `delete from public.profiles where id = '${TEACHER_ID}'`),
    ).rejects.toThrow(/permission denied/);
  });

  it("administrador cadastra disciplinas e professor não", async () => {
    await runAs(
      ADMIN_ID,
      `insert into public.disciplines (name, short_name, color_key, default_weekly_periods)
       values ('Matemática', 'MAT', 'brand', 5)`,
    );

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.disciplines",
    );
    expect(rows.rows[0].total).toBe(1);

    await expect(
      runAs(
        TEACHER_ID,
        `insert into public.disciplines (name, short_name) values ('Física', 'FIS')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("mantém nome e sigla únicos sem diferenciar maiúsculas", async () => {
    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.disciplines (name, short_name) values ('matemática', 'MT2')`,
      ),
    ).rejects.toThrow(/duplicate key/);

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.disciplines (name, short_name) values ('Física', 'mat')`,
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it("professor lê disciplinas, mas não altera nem exclui", async () => {
    await runAs(
      TEACHER_ID,
      `update public.disciplines set name = 'Alterada' where short_name = 'MAT'`,
    );

    const rows = await db.query<{ name: string; status: string }>(
      "select name, status from public.disciplines where short_name = 'MAT'",
    );
    expect(rows.rows[0].name).toBe("Matemática");
    expect(rows.rows[0].status).toBe("active");

    await expect(
      runAs(TEACHER_ID, "delete from public.disciplines"),
    ).rejects.toThrow(/permission denied/);
  });

  it("desativa disciplina sem excluir e mantém a leitura", async () => {
    await runAs(
      ADMIN_ID,
      `update public.disciplines set status = 'inactive' where short_name = 'MAT'`,
    );

    const asTeacher = await runAs<{ status: string }>(
      TEACHER_ID,
      "select status from public.disciplines where short_name = 'MAT'",
    );
    expect(asTeacher.rows[0].status).toBe("inactive");

    await expect(
      runAs(ADMIN_ID, "delete from public.disciplines"),
    ).rejects.toThrow(/permission denied/);
  });
});

function teacherPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    full_name: "Maria de Souza",
    functional_id: "FUNC-1",
    email: "maria@escola.com",
    phone: null,
    contract_hours: 40,
    weekly_teaching_periods: 20,
    weekly_planning_periods: 10,
    profile_id: null,
    notes: null,
    discipline_ids: [],
    ...overrides,
  });
}

async function disciplineId() {
  const rows = await db.query<{ id: string }>(
    "select id from public.disciplines where short_name = 'MAT'",
  );
  return rows.rows[0].id;
}

async function saveTeacherAs(
  userId: string,
  payload: string,
): Promise<string> {
  const result = await runAs<{ id: string }>(
    userId,
    "select public.save_teacher($1::jsonb) as id",
    [payload],
  );
  return result.rows[0].id;
}

describe("professores", () => {
  it("expõe save_teacher com o parâmetro payload esperado pelo PostgREST", async () => {
    const rows = await db.query<{ proargnames: string[] }>(
      "select proargnames from pg_proc where proname = 'save_teacher' and pronamespace = 'public'::regnamespace",
    );

    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0].proargnames).toEqual(["payload"]);
  });

  it("cadastra professor e habilitações em uma única transação", async () => {
    const mat = await disciplineId();
    const id = await saveTeacherAs(
      ADMIN_ID,
      teacherPayload({ discipline_ids: [mat] }),
    );

    const teacher = await db.query<{
      full_name: string;
      functional_id: string;
      weekly_teaching_periods: number;
      weekly_planning_periods: number;
      status: string;
    }>("select * from public.teachers where id = $1", [id]);

    expect(teacher.rows).toHaveLength(1);
    expect(teacher.rows[0]).toMatchObject({
      full_name: "Maria de Souza",
      functional_id: "FUNC-1",
      weekly_teaching_periods: 20,
      weekly_planning_periods: 10,
      status: "active",
    });

    const links = await db.query<{ discipline_id: string }>(
      "select discipline_id from public.teacher_disciplines where teacher_id = $1",
      [id],
    );
    expect(links.rows).toHaveLength(1);
    expect(links.rows[0].discipline_id).toBe(mat);
  });

  it("não deixa cadastro parcial quando uma disciplina não existe", async () => {
    await expect(
      saveTeacherAs(
        ADMIN_ID,
        teacherPayload({
          functional_id: "FUNC-ERRO",
          email: "erro@escola.com",
          discipline_ids: ["3f2504e0-4f89-41d3-9a0c-0305e82c3399"],
        }),
      ),
    ).rejects.toThrow(/foreign key/);

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.teachers where functional_id = 'FUNC-ERRO'",
    );
    expect(rows.rows[0].total).toBe(0);
  });

  it("professor vê apenas o próprio cadastro docente", async () => {
    const mat = await disciplineId();
    await saveTeacherAs(
      ADMIN_ID,
      teacherPayload({
        full_name: "Professor Teste Cadastro",
        functional_id: "FUNC-PROF",
        email: "professor@escola.com",
        profile_id: TEACHER_ID,
        weekly_teaching_periods: 45,
        weekly_planning_periods: 5,
        discipline_ids: [mat],
      }),
    );

    const rows = await runAs<{ id: string; full_name: string }>(
      TEACHER_ID,
      "select id, full_name from public.teachers",
    );

    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0].full_name).toBe("Professor Teste Cadastro");

    const links = await runAs<{ total: number }>(
      TEACHER_ID,
      "select count(*)::int as total from public.teacher_disciplines",
    );
    expect(links.rows[0].total).toBe(1);
  });

  it("professor não cadastra, não altera outro professor e não exclui", async () => {
    await expect(
      saveTeacherAs(
        TEACHER_ID,
        teacherPayload({ functional_id: "FUNC-INVASAO" }),
      ),
    ).rejects.toThrow(/Apenas a coordenação/);

    await runAs(
      TEACHER_ID,
      `update public.teachers set full_name = 'Invadido' where functional_id = 'FUNC-1'`,
    );

    const rows = await db.query<{ full_name: string }>(
      "select full_name from public.teachers where functional_id = 'FUNC-1'",
    );
    expect(rows.rows[0].full_name).toBe("Maria de Souza");

    await expect(
      runAs(ADMIN_ID, "delete from public.teachers"),
    ).rejects.toThrow(/permission denied/);
  });

  it("mantém matrícula e conta de acesso únicas", async () => {
    await expect(
      saveTeacherAs(
        ADMIN_ID,
        teacherPayload({
          full_name: "Outra Maria",
          email: "outra@escola.com",
        }),
      ),
    ).rejects.toThrow(/duplicate key/);

    await expect(
      saveTeacherAs(
        ADMIN_ID,
        teacherPayload({
          full_name: "Vínculo Duplicado",
          functional_id: "FUNC-DUP",
          email: "duplicado@escola.com",
          profile_id: TEACHER_ID,
        }),
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it("atualiza professor e substitui habilitações", async () => {
    const rows = await db.query<{ id: string }>(
      "select id from public.teachers where functional_id = 'FUNC-1'",
    );
    const id = rows.rows[0].id;

    const saved = await saveTeacherAs(
      ADMIN_ID,
      teacherPayload({
        id,
        full_name: "Maria de Souza Lima",
        weekly_teaching_periods: 25,
        discipline_ids: [],
      }),
    );
    expect(saved).toBe(id);

    const teacher = await db.query<{
      full_name: string;
      weekly_teaching_periods: number;
    }>("select full_name, weekly_teaching_periods from public.teachers where id = $1", [
      id,
    ]);
    expect(teacher.rows[0].full_name).toBe("Maria de Souza Lima");
    expect(teacher.rows[0].weekly_teaching_periods).toBe(25);

    const links = await db.query<{ total: number }>(
      "select count(*)::int as total from public.teacher_disciplines where teacher_id = $1",
      [id],
    );
    expect(links.rows[0].total).toBe(0);
  });

  it("desfaz a edição inteira quando uma habilitação falha", async () => {
    const rows = await db.query<{ id: string }>(
      "select id from public.teachers where functional_id = 'FUNC-1'",
    );
    const id = rows.rows[0].id;

    await expect(
      saveTeacherAs(
        ADMIN_ID,
        teacherPayload({
          id,
          full_name: "Nome Que Não Deve Ficar",
          discipline_ids: ["3f2504e0-4f89-41d3-9a0c-0305e82c3399"],
        }),
      ),
    ).rejects.toThrow(/foreign key/);

    const teacher = await db.query<{ full_name: string }>(
      "select full_name from public.teachers where id = $1",
      [id],
    );
    expect(teacher.rows[0].full_name).toBe("Maria de Souza Lima");
  });

  it("desativa professor sem excluir e mantém o cadastro", async () => {
    await runAs(
      ADMIN_ID,
      `update public.teachers set status = 'inactive' where functional_id = 'FUNC-1'`,
    );

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.teachers where functional_id = 'FUNC-1' and status = 'inactive'",
    );
    expect(rows.rows[0].total).toBe(1);
  });
});

function classPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    name: "1º Ano A",
    grade_level: "1º ano do ensino médio",
    shift: "morning",
    student_count: 35,
    days_per_week: 5,
    periods_per_day: 9,
    notes: null,
    disciplines: [],
    ...overrides,
  });
}

async function teacherIdByFunctionalId(functionalId: string) {
  const rows = await db.query<{ id: string }>(
    "select id from public.teachers where functional_id = $1",
    [functionalId],
  );
  return rows.rows[0]?.id ?? null;
}

async function saveClassAs(userId: string, payload: string): Promise<string> {
  const result = await runAs<{ id: string }>(
    userId,
    "select public.save_class($1::jsonb) as id",
    [payload],
  );
  return result.rows[0].id;
}

describe("turmas", () => {
  it("cadastra turma com grade fechada e professor habilitado", async () => {
    const mat = await disciplineId();
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");

    const id = await saveClassAs(
      ADMIN_ID,
      classPayload({
        disciplines: [
          {
            discipline_id: mat,
            weekly_periods: 45,
            teacher_id: teacherId,
          },
        ],
      }),
    );

    const schoolClass = await db.query<{
      name: string;
      weekly_capacity: number;
      student_count: number;
    }>("select * from public.classes where id = $1", [id]);

    expect(schoolClass.rows[0]).toMatchObject({
      name: "1º Ano A",
      weekly_capacity: 45,
      student_count: 35,
    });

    const links = await db.query<{
      discipline_id: string;
      teacher_id: string;
      weekly_periods: number;
    }>(
      "select discipline_id, teacher_id, weekly_periods from public.class_disciplines where class_id = $1",
      [id],
    );
    expect(links.rows).toHaveLength(1);
    expect(links.rows[0]).toMatchObject({
      discipline_id: mat,
      teacher_id: teacherId,
      weekly_periods: 45,
    });

    // Qualquer usuário autenticado pode consultar as turmas.
    const asTeacher = await runAs<{ total: number }>(
      TEACHER_ID,
      "select count(*)::int as total from public.classes",
    );
    expect(asTeacher.rows[0].total).toBe(1);
  });

  it("recusa grade que não fecha a capacidade e não grava nada", async () => {
    const mat = await disciplineId();

    await expect(
      saveClassAs(
        ADMIN_ID,
        classPayload({
          name: "2º Ano B",
          disciplines: [
            { discipline_id: mat, weekly_periods: 44, teacher_id: null },
          ],
        }),
      ),
    ).rejects.toThrow(/capacidade/);

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.classes where name = '2º Ano B'",
    );
    expect(rows.rows[0].total).toBe(0);
  });

  it("recusa professor não habilitado na disciplina", async () => {
    const mat = await disciplineId();
    const semHabilitacao = await saveTeacherAs(
      ADMIN_ID,
      teacherPayload({
        full_name: "Sem Habilitação",
        functional_id: "FUNC-SEM",
        email: "sem@escola.com",
        discipline_ids: [],
      }),
    );

    await expect(
      saveClassAs(
        ADMIN_ID,
        classPayload({
          name: "3º Ano C",
          disciplines: [
            {
              discipline_id: mat,
              weekly_periods: 45,
              teacher_id: semHabilitacao,
            },
          ],
        }),
      ),
    ).rejects.toThrow(/habilitado/);

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.classes where name = '3º Ano C'",
    );
    expect(rows.rows[0].total).toBe(0);
  });

  it("substitui a grade ao editar e desfaz tudo em caso de erro", async () => {
    const mat = await disciplineId();
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");

    await db.exec(
      `insert into public.disciplines (name, short_name) values ('Física', 'FIS')`,
    );
    const fisica = await db.query<{ id: string }>(
      "select id from public.disciplines where short_name = 'FIS'",
    );

    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const classId = classRows.rows[0].id;

    await saveClassAs(
      ADMIN_ID,
      classPayload({
        id: classId,
        disciplines: [
          { discipline_id: mat, weekly_periods: 25, teacher_id: teacherId },
          { discipline_id: fisica.rows[0].id, weekly_periods: 20, teacher_id: null },
        ],
      }),
    );

    let links = await db.query<{ total: number; soma: number }>(
      "select count(*)::int as total, coalesce(sum(weekly_periods), 0)::int as soma from public.class_disciplines where class_id = $1",
      [classId],
    );
    expect(links.rows[0]).toMatchObject({ total: 2, soma: 45 });

    await expect(
      saveClassAs(
        ADMIN_ID,
        classPayload({
          id: classId,
          disciplines: [
            {
              discipline_id: "3f2504e0-4f89-41d3-9a0c-0305e82c3399",
              weekly_periods: 45,
              teacher_id: null,
            },
          ],
        }),
      ),
    ).rejects.toThrow(/foreign key/);

    links = await db.query<{ total: number; soma: number }>(
      "select count(*)::int as total, coalesce(sum(weekly_periods), 0)::int as soma from public.class_disciplines where class_id = $1",
      [classId],
    );
    expect(links.rows[0]).toMatchObject({ total: 2, soma: 45 });
  });

  it("professor não cria nem altera turmas e ninguém exclui", async () => {
    const mat = await disciplineId();

    await expect(
      saveClassAs(
        TEACHER_ID,
        classPayload({
          name: "Turma Invadida",
          disciplines: [
            { discipline_id: mat, weekly_periods: 45, teacher_id: null },
          ],
        }),
      ),
    ).rejects.toThrow(/Apenas a coordenação/);

    await runAs(
      TEACHER_ID,
      "update public.classes set name = 'Invadida' where name = '1º Ano A'",
    );

    const rows = await db.query<{ name: string }>(
      "select name from public.classes where name = '1º Ano A'",
    );
    expect(rows.rows[0].name).toBe("1º Ano A");

    await expect(
      runAs(ADMIN_ID, "delete from public.classes"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("cargas horárias", () => {
  it("impede reduzir a regência abaixo dos períodos atribuídos", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    expect(teacherId).toBeTruthy();

    await expect(
      runAs(
        ADMIN_ID,
        "update public.teachers set weekly_teaching_periods = 24 where id = $1",
        [teacherId],
      ),
    ).rejects.toThrow(/não pode ser menor que os 25/);

    const preserved = await db.query<{ weekly_teaching_periods: number }>(
      "select weekly_teaching_periods from public.teachers where id = $1",
      [teacherId],
    );
    expect(preserved.rows[0].weekly_teaching_periods).toBe(45);

    await runAs(
      ADMIN_ID,
      "update public.teachers set weekly_teaching_periods = 25 where id = $1",
      [teacherId],
    );

    const updated = await db.query<{ weekly_teaching_periods: number }>(
      "select weekly_teaching_periods from public.teachers where id = $1",
      [teacherId],
    );
    expect(updated.rows[0].weekly_teaching_periods).toBe(25);
  });

  it("recusa atribuir períodos acima da carga cadastrada", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const mat = await disciplineId();

    await expect(
      saveClassAs(
        ADMIN_ID,
        classPayload({
          name: "2º Ano B",
          disciplines: [
            { discipline_id: mat, weekly_periods: 45, teacher_id: teacherId },
          ],
        }),
      ),
    ).rejects.toThrow(/ultrapassaria/);

    const rows = await db.query<{ total: number }>(
      "select count(*)::int as total from public.classes where name = '2º Ano B'",
    );
    expect(rows.rows[0].total).toBe(0);
  });

  it("edita a turma sem acusar sobrecarga falsa nos períodos mantidos", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const mat = await disciplineId();

    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const classId = classRows.rows[0].id;

    await saveClassAs(
      ADMIN_ID,
      classPayload({
        id: classId,
        days_per_week: 5,
        periods_per_day: 5,
        disciplines: [
          { discipline_id: mat, weekly_periods: 25, teacher_id: teacherId },
        ],
      }),
    );

    const links = await db.query<{ total: number; soma: number }>(
      "select count(*)::int as total, coalesce(sum(weekly_periods), 0)::int as soma from public.class_disciplines where class_id = $1",
      [classId],
    );
    expect(links.rows[0]).toMatchObject({ total: 1, soma: 25 });

    const assigned = await db.query<{ total: number }>(
      "select coalesce(sum(weekly_periods), 0)::int as total from public.class_disciplines where teacher_id = $1",
      [teacherId],
    );
    expect(assigned.rows[0].total).toBe(25);
  });

  it("bloqueia gravação direta na grade acima da carga", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const fisica = await db.query<{ id: string }>(
      "select id from public.disciplines where short_name = 'FIS'",
    );
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.class_disciplines
           (class_id, discipline_id, teacher_id, weekly_periods)
         values ($1, $2, $3, 1)`,
        [classRows.rows[0].id, fisica.rows[0].id, teacherId],
      ),
    ).rejects.toThrow(/ultrapassaria/);
  });
});

function availabilityPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    teacher_id: null,
    notes: null,
    submit: false,
    slots: [],
    ...overrides,
  });
}

async function saveAvailabilityAs(
  userId: string,
  payload: string,
): Promise<string> {
  const result = await runAs<{ id: string }>(
    userId,
    "select public.save_availability($1::jsonb) as id",
    [payload],
  );
  return result.rows[0].id;
}

describe("disponibilidades", () => {
  it("professor grava a própria disponibilidade e envia para análise", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");

    const submissionId = await saveAvailabilityAs(
      TEACHER_ID,
      availabilityPayload({
        notes: "Sem sextas à tarde.",
        submit: true,
        slots: [
          { weekday: 1, period: 1, kind: "unavailable" },
          { weekday: 2, period: 3, kind: "preferred" },
        ],
      }),
    );

    const submission = await db.query<{
      teacher_id: string;
      status: string;
      submitted_at: string | null;
      notes: string;
    }>("select * from public.availability_submissions where id = $1", [
      submissionId,
    ]);

    expect(submission.rows[0]).toMatchObject({
      teacher_id: teacherId,
      status: "submitted",
      notes: "Sem sextas à tarde.",
    });
    expect(submission.rows[0].submitted_at).not.toBeNull();

    const slots = await db.query<{ weekday: number; period: number; kind: string }>(
      "select weekday, period, kind from public.availability_slots where submission_id = $1 order by weekday, period",
      [submissionId],
    );
    expect(slots.rows).toEqual([
      { weekday: 1, period: 1, kind: "unavailable" },
      { weekday: 2, period: 3, kind: "preferred" },
    ]);
  });

  it("coordenação aprova a disponibilidade enviada", async () => {
    const submission = await db.query<{ id: string }>(
      "select id from public.availability_submissions where status = 'submitted'",
    );
    const submissionId = submission.rows[0].id;

    await runAs(
      ADMIN_ID,
      "select public.review_availability($1::jsonb)",
      [
        JSON.stringify({
          submission_id: submissionId,
          decision: "approved",
          review_notes: "Semana conferida.",
        }),
      ],
    );

    const rows = await db.query<{
      status: string;
      reviewed_by: string;
      review_notes: string;
    }>(
      "select status, reviewed_by, review_notes from public.availability_submissions where id = $1",
      [submissionId],
    );

    expect(rows.rows[0]).toMatchObject({
      status: "approved",
      reviewed_by: ADMIN_ID,
      review_notes: "Semana conferida.",
    });
  });

  it("professor não analisa a própria disponibilidade", async () => {
    const submissionId = await saveAvailabilityAs(
      TEACHER_ID,
      availabilityPayload({
        submit: true,
        slots: [{ weekday: 3, period: 2, kind: "preferred" }],
      }),
    );

    await expect(
      runAs(TEACHER_ID, "select public.review_availability($1::jsonb)", [
        JSON.stringify({
          submission_id: submissionId,
          decision: "approved",
          review_notes: null,
        }),
      ]),
    ).rejects.toThrow(/Apenas a coordenação/);
  });

  it("recusa período fora da semana letiva configurada", async () => {
    await expect(
      saveAvailabilityAs(
        TEACHER_ID,
        availabilityPayload({
          slots: [{ weekday: 6, period: 1, kind: "unavailable" }],
        }),
      ),
    ).rejects.toThrow(/fora da semana letiva/);
  });
});

function environmentPayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    name: "Sala Maker",
    description: "Espaço de testes.",
    capacity: 30,
    restrictions: null,
    discipline_ids: [],
    teacher_ids: [],
    class_ids: [],
    blocks: [],
    ...overrides,
  });
}

describe("ambientes escolares", () => {
  it("cadastra ambiente, elegibilidades e bloqueios em uma transação", async () => {
    const mat = await disciplineId();

    const result = await runAs<{ id: string }>(
      ADMIN_ID,
      "select public.save_environment($1::jsonb) as id",
      [environmentPayload({ discipline_ids: [mat], blocks: [{ weekday: 1, period: 1 }] })],
    );
    const environmentId = result.rows[0].id;

    const environment = await db.query<{ name: string; capacity: number }>(
      "select name, capacity from public.environments where id = $1",
      [environmentId],
    );
    expect(environment.rows[0]).toMatchObject({
      name: "Sala Maker",
      capacity: 30,
    });

    const links = await db.query<{ discipline_id: string }>(
      "select discipline_id from public.environment_disciplines where environment_id = $1",
      [environmentId],
    );
    expect(links.rows).toHaveLength(1);
    expect(links.rows[0].discipline_id).toBe(mat);

    const blocks = await db.query<{ weekday: number; period: number }>(
      "select weekday, period from public.environment_blocks where environment_id = $1",
      [environmentId],
    );
    expect(blocks.rows).toEqual([{ weekday: 1, period: 1 }]);
  });

  it("não permite dois ambientes com o mesmo nome", async () => {
    await expect(
      runAs(ADMIN_ID, "select public.save_environment($1::jsonb)", [
        environmentPayload({ name: "Sala Maker" }),
      ]),
    ).rejects.toThrow(/duplicate key|unique/i);
  });

  it("recusa bloqueio fora da semana letiva", async () => {
    await expect(
      runAs(ADMIN_ID, "select public.save_environment($1::jsonb)", [
        environmentPayload({
          name: "Sala de Teste",
          blocks: [{ weekday: 7, period: 1 }],
        }),
      ]),
    ).rejects.toThrow(/fora da semana letiva/);
  });

  it("professor não cadastra ambiente", async () => {
    await expect(
      runAs(TEACHER_ID, "select public.save_environment($1::jsonb)", [
        environmentPayload({ name: "Sala do Professor" }),
      ]),
    ).rejects.toThrow(/Apenas a coordenação/);
  });
});

function lessonEntry(overrides: Record<string, unknown> = {}) {
  return {
    kind: "lesson",
    class_id: null,
    discipline_id: null,
    teacher_id: null,
    environment_id: null,
    planning_category_id: null,
    weekday: 1,
    period: 1,
    locked: false,
    ...overrides,
  };
}

async function saveVersionAs(
  userId: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const result = await runAs<{ id: string }>(
    userId,
    "select public.save_schedule_version($1::jsonb) as id",
    [JSON.stringify(payload)],
  );
  return result.rows[0].id;
}

let scheduleVersionId: string;

describe("montagem de horários", () => {
  it("grava versão, aulas e planejamento em uma transação", async () => {
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const mat = await disciplineId();
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const category = await db.query<{ id: string }>(
      "select id from public.planning_categories where key = 'presencial'",
    );

    const versionId = await saveVersionAs(ADMIN_ID, {
      name: "Montagem de teste",
      mode: "complete",
      engine_status: "optimal",
      stats: { lessons_assigned: 1, fill_percentage: 100 },
      entries: [
        lessonEntry({
          class_id: classRows.rows[0].id,
          discipline_id: mat,
          teacher_id: teacherId,
          weekday: 1,
          period: 1,
        }),
        {
          kind: "planning",
          teacher_id: teacherId,
          planning_category_id: category.rows[0].id,
          weekday: 1,
          period: 2,
        },
      ],
    });

    const version = await db.query<{ status: string; mode: string }>(
      "select status, mode from public.schedule_versions where id = $1",
      [versionId],
    );
    expect(version.rows[0]).toMatchObject({ status: "draft", mode: "complete" });

    const entries = await db.query<{ kind: string }>(
      "select kind from public.schedule_entries where version_id = $1 order by kind",
      [versionId],
    );
    expect(entries.rows.map((row) => row.kind)).toEqual(["lesson", "planning"]);

    // Guarda o id para os próximos testes do mesmo bloco.
    scheduleVersionId = versionId;
  });

  it("impede duas aulas da mesma turma no mesmo período", async () => {
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const fisica = await db.query<{ id: string }>(
      "select id from public.disciplines where short_name = 'FIS'",
    );
    const versionId = scheduleVersionId;

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.schedule_entries
           (version_id, kind, class_id, discipline_id, weekday, period)
         values ($1, 'lesson', $2, $3, 1, 1)`,
        [versionId, classRows.rows[0].id, fisica.rows[0].id],
      ),
    ).rejects.toThrow(/duplicate key|unique/i);
  });

  it("não aloca professor em período indisponível", async () => {
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const mat = await disciplineId();
    const versionId = scheduleVersionId;

    await db.exec(
      `insert into public.availability_submissions (teacher_id, status)
       values ('${maria}', 'draft')`,
    );

    const submission = await db.query<{ id: string }>(
      "select id from public.availability_submissions where teacher_id = $1",
      [maria],
    );

    await db.exec(
      `insert into public.availability_slots (submission_id, weekday, period, kind)
       values ('${submission.rows[0].id}', 2, 2, 'unavailable')`,
    );

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.schedule_entries
           (version_id, kind, class_id, discipline_id, teacher_id, weekday, period)
         values ($1, 'lesson', $2, $3, $4, 2, 2)`,
        [versionId, classRows.rows[0].id, mat, maria],
      ),
    ).rejects.toThrow(/indisponível/);

    await db.exec(
      `delete from public.availability_submissions where teacher_id = '${maria}'`,
    );
  });

  it("não usa ambiente para disciplina não elegível", async () => {
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const mat = await disciplineId();
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const versionId = scheduleVersionId;

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.schedule_entries
           (version_id, kind, class_id, discipline_id, environment_id, weekday, period)
         values ($1, 'lesson', $2, $3, $4, 1, 3)`,
        [versionId, classRows.rows[0].id, mat, biblioteca.rows[0].id],
      ),
    ).rejects.toThrow(/não é elegível/);
  });

  it("professor não grava nem altera entradas de horário", async () => {
    const versionId = scheduleVersionId;

    await expect(
      runAs(
        TEACHER_ID,
        `insert into public.schedule_entries
           (version_id, kind, teacher_id, planning_category_id, weekday, period)
         select $1, 'planning', t.id, p.id, 3, 3
         from public.teachers t, public.planning_categories p
         where t.functional_id = 'FUNC-PROF' and p.key = 'presencial'`,
        [versionId],
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("aprova a versão e impede alterá-la depois", async () => {
    const versionId = scheduleVersionId;

    await runAs(ADMIN_ID, "select public.approve_schedule_version($1::jsonb)", [
      JSON.stringify({ id: versionId }),
    ]);

    const approved = await db.query<{ status: string; approved_by: string }>(
      "select status, approved_by from public.schedule_versions where id = $1",
      [versionId],
    );
    expect(approved.rows[0]).toMatchObject({
      status: "approved",
      approved_by: ADMIN_ID,
    });

    await expect(
      saveVersionAs(ADMIN_ID, { id: versionId, name: "Tentativa de edição" }),
    ).rejects.toThrow(/Somente versões em rascunho/);
  });

  it("substitui a versão aprovada anterior e recusa versão vazia", async () => {
    const previous = scheduleVersionId;

    const empty = await saveVersionAs(ADMIN_ID, { name: "Versão vazia" });
    await expect(
      runAs(ADMIN_ID, "select public.approve_schedule_version($1::jsonb)", [
        JSON.stringify({ id: empty }),
      ]),
    ).rejects.toThrow(/vazia/);

    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const mat = await disciplineId();

    const next = await saveVersionAs(ADMIN_ID, {
      name: "Segunda montagem",
      entries: [
        lessonEntry({
          class_id: classRows.rows[0].id,
          discipline_id: mat,
          weekday: 2,
          period: 2,
        }),
      ],
    });

    await runAs(ADMIN_ID, "select public.approve_schedule_version($1::jsonb)", [
      JSON.stringify({ id: next }),
    ]);

    const statuses = await db.query<{ id: string; status: string }>(
      "select id, status from public.schedule_versions where id in ($1, $2) order by status",
      [previous, next],
    );
    expect(statuses.rows.map((row) => row.status)).toEqual([
      "approved",
      "superseded",
    ]);

    const approvedCount = await db.query<{ total: number }>(
      "select count(*)::int as total from public.schedule_versions where status = 'approved'",
    );
    expect(approvedCount.rows[0].total).toBe(1);
  });

  it("duplica a versão aprovada para simulação sem alterar a origem", async () => {
    const source = await db.query<{ id: string }>(
      "select id from public.schedule_versions where status = 'approved'",
    );
    const sourceId = source.rows[0].id;

    const result = await runAs<{ id: string }>(
      ADMIN_ID,
      "select public.duplicate_schedule_version($1::jsonb) as id",
      [JSON.stringify({ source_version_id: sourceId })],
    );
    const copyId = result.rows[0].id;

    const copy = await db.query<{
      status: string;
      mode: string;
      base_version_id: string;
      name: string;
    }>(
      "select status, mode, base_version_id, name from public.schedule_versions where id = $1",
      [copyId],
    );

    expect(copy.rows[0]).toMatchObject({
      status: "draft",
      mode: "manual",
      base_version_id: sourceId,
    });
    expect(copy.rows[0].name).toMatch(/^Simulação de /);

    const counts = await db.query<{ origem: number; copia: number }>(
      `select
         (select count(*)::int from public.schedule_entries where version_id = $1) as origem,
         (select count(*)::int from public.schedule_entries where version_id = $2) as copia`,
      [sourceId, copyId],
    );
    expect(counts.rows[0].copia).toBe(counts.rows[0].origem);

    await expect(
      runAs(
        TEACHER_ID,
        "select public.duplicate_schedule_version($1::jsonb)",
        [JSON.stringify({ source_version_id: sourceId })],
      ),
    ).rejects.toThrow(/Apenas a coordenação/);
  });

  it("professor vê apenas a versão aprovada e as próprias entradas", async () => {
    const classRows = await db.query<{ id: string }>(
      "select id from public.classes where name = '1º Ano A'",
    );
    const mat = await disciplineId();
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");

    const versionId = await saveVersionAs(ADMIN_ID, {
      name: "Versão da professora",
      entries: [
        lessonEntry({
          class_id: classRows.rows[0].id,
          discipline_id: mat,
          teacher_id: teacherId,
          weekday: 4,
          period: 1,
        }),
        lessonEntry({
          class_id: classRows.rows[0].id,
          discipline_id: mat,
          teacher_id: null,
          weekday: 4,
          period: 2,
        }),
      ],
    });

    await runAs(ADMIN_ID, "select public.approve_schedule_version($1::jsonb)", [
      JSON.stringify({ id: versionId }),
    ]);

    const versions = await runAs<{ total: number }>(
      TEACHER_ID,
      "select count(*)::int as total from public.schedule_versions",
    );
    expect(versions.rows[0].total).toBe(1);

    const entries = await runAs<{ teacher_id: string }>(
      TEACHER_ID,
      "select teacher_id from public.schedule_entries",
    );
    expect(entries.rows).toHaveLength(1);
    expect(entries.rows[0].teacher_id).toBe(teacherId);

    const names = await runAs<{ total: number }>(
      TEACHER_ID,
      "select count(*)::int as total from public.teacher_names()",
    );
    expect(names.rows[0].total).toBe(1);
  });

  it("gestão consulta a versão aprovada sem acessar rascunhos", async () => {
    await db.exec(
      `update public.profiles set role = 'management' where id = '${TEACHER_ID}'`,
    );

    try {
      const versions = await runAs<{ total: number }>(
        TEACHER_ID,
        "select count(*)::int as total from public.schedule_versions",
      );
      expect(versions.rows[0].total).toBe(1);

      const entries = await runAs<{ total: number }>(
        TEACHER_ID,
        "select count(*)::int as total from public.schedule_entries",
      );
      expect(entries.rows[0].total).toBe(2);

      const names = await runAs<{ total: number }>(
        TEACHER_ID,
        "select count(*)::int as total from public.teacher_names()",
      );
      expect(names.rows[0].total).toBeGreaterThanOrEqual(2);

      const drafts = await db.query<{ total: number }>(
        "select count(*)::int as total from public.schedule_versions where status = 'draft'",
      );
      expect(drafts.rows[0].total).toBeGreaterThan(0);
    } finally {
      await db.exec(
        `update public.profiles set role = 'teacher' where id = '${TEACHER_ID}'`,
      );
    }
  });

  it("não altera entradas de uma versão aprovada", async () => {
    const approved = await db.query<{ id: string }>(
      "select id from public.schedule_versions where status = 'approved'",
    );
    const entry = await db.query<{ id: string }>(
      "select id from public.schedule_entries where version_id = $1 limit 1",
      [approved.rows[0].id],
    );

    await expect(
      runAs(ADMIN_ID, "delete from public.schedule_entries where id = $1", [
        entry.rows[0].id,
      ]),
    ).rejects.toThrow(/aprovados não podem ser alterados/);

    await expect(
      runAs(
        ADMIN_ID,
        "update public.schedule_entries set period = 8 where id = $1",
        [entry.rows[0].id],
      ),
    ).rejects.toThrow(/aprovados não podem ser alterados/);
  });
});

describe("planejamentos", () => {
  it("equipe cadastra categoria e professor apenas consulta", async () => {
    await runAs(
      ADMIN_ID,
      `insert into public.planning_categories
         (key, name, color_key, requires_presence, allowed_weekdays, allowed_periods, sort_order)
       values ('teste', 'Categoria de Teste', 'teal', false, '{1}', '{1,2}', 99)`,
    );

    const asTeacher = await runAs<{ name: string }>(
      TEACHER_ID,
      "select name from public.planning_categories where key = 'teste'",
    );
    expect(asTeacher.rows[0].name).toBe("Categoria de Teste");
  });

  it("professor não altera categorias de planejamento", async () => {
    await expect(
      runAs(
        TEACHER_ID,
        `insert into public.planning_categories
           (key, name, allowed_weekdays, allowed_periods)
         values ('invasao', 'Invasão', '{1}', '{1}')`,
      ),
    ).rejects.toThrow(/row-level security/i);
  });
});

function futureWeekday(offsetDays: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

function futureSaturday(offsetDays: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  while (date.getUTCDay() !== 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

describe("reservas de ambientes", () => {
  it("professor reserva em nome próprio e equipe reserva em nome de outro", async () => {
    // A reserva precisa de professores ativos; Maria foi desativada nos testes
    // de exclusão lógica, então volta a ficar ativa neste bloco final.
    await db.exec(
      "update public.teachers set status = 'active' where functional_id = 'FUNC-1'",
    );

    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const environmentId = biblioteca.rows[0].id;
    const date = futureWeekday(2);

    await runAs(
      TEACHER_ID,
      `insert into public.environment_reservations
         (environment_id, teacher_id, reservation_date, period)
       values ($1, $2, $3, 1)`,
      [environmentId, teacherId, date],
    );

    const own = await runAs<{ teacher_id: string }>(
      TEACHER_ID,
      "select teacher_id from public.environment_reservations",
    );
    expect(own.rows).toHaveLength(1);
    expect(own.rows[0].teacher_id).toBe(teacherId);

    await expect(
      runAs(
        TEACHER_ID,
        `insert into public.environment_reservations
           (environment_id, teacher_id, reservation_date, period)
         values ($1, $2, $3, 2)`,
        [environmentId, maria, date],
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("professor enxerga reservas ativas de colegas, mas não o histórico cancelado", async () => {
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const environmentId = biblioteca.rows[0].id;
    const date = futureWeekday(5);

    const inserted = await runAs<{ id: string }>(
      ADMIN_ID,
      `insert into public.environment_reservations
         (environment_id, teacher_id, reservation_date, period)
       values ($1, $2, $3, 1)
       returning id`,
      [environmentId, maria, date],
    );

    const visible = await runAs<{ teacher_id: string }>(
      TEACHER_ID,
      `select teacher_id from public.environment_reservations
       where reservation_date = $1 and status = 'reserved'`,
      [date],
    );
    expect(visible.rows).toHaveLength(1);
    expect(visible.rows[0].teacher_id).toBe(maria);

    await runAs(
      ADMIN_ID,
      `update public.environment_reservations
       set status = 'cancelled', cancelled_at = now()
       where id = $1`,
      [inserted.rows[0].id],
    );

    const hidden = await runAs(
      TEACHER_ID,
      "select id from public.environment_reservations where reservation_date = $1",
      [date],
    );
    expect(hidden.rows).toHaveLength(0);
  });

  it("impede duas reservas do mesmo ambiente no mesmo período", async () => {
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const date = futureWeekday(2);

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.environment_reservations
           (environment_id, teacher_id, reservation_date, period)
         values ($1, $2, $3, 1)`,
        [biblioteca.rows[0].id, maria, date],
      ),
    ).rejects.toThrow(/duplicate key|unique/i);
  });

  it("recusa reserva em sábado, fora da semana letiva", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );

    await expect(
      runAs(
        ADMIN_ID,
        `insert into public.environment_reservations
           (environment_id, teacher_id, reservation_date, period)
         values ($1, $2, $3, 1)`,
        [biblioteca.rows[0].id, teacherId, futureSaturday(2)],
      ),
    ).rejects.toThrow(/dia letivo/i);
  });

  it("cancelar libera o período para outra reserva", async () => {
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const date = futureWeekday(2);

    await runAs(
      TEACHER_ID,
      `update public.environment_reservations
       set status = 'cancelled', cancelled_at = now()
       where reservation_date = $1 and period = 1`,
      [date],
    );

    const cancelled = await db.query<{ status: string }>(
      "select status from public.environment_reservations where reservation_date = $1 and period = 1",
      [date],
    );
    expect(cancelled.rows[0].status).toBe("cancelled");

    await runAs(
      ADMIN_ID,
      `insert into public.environment_reservations
         (environment_id, teacher_id, reservation_date, period)
       values ($1, $2, $3, 1)`,
      [biblioteca.rows[0].id, maria, date],
    );

    const total = await db.query<{ total: number }>(
      "select count(*)::int as total from public.environment_reservations where reservation_date = $1 and period = 1 and status = 'reserved'",
      [date],
    );
    expect(total.rows[0].total).toBe(1);
  });

  it("reserva várias aulas de uma vez e não grava nada se uma falhar", async () => {
    const teacherId = await teacherIdByFunctionalId("FUNC-PROF");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const environmentId = biblioteca.rows[0].id;
    const date = futureWeekday(9);

    const saved = await runAs<{ total: number }>(
      ADMIN_ID,
      "select public.save_reservations($1::jsonb) as total",
      [
        JSON.stringify({
          environment_id: environmentId,
          teacher_id: teacherId,
          reservation_date: date,
          periods: [3, 4],
          notes: null,
        }),
      ],
    );
    expect(saved.rows[0].total).toBe(2);

    await expect(
      runAs(ADMIN_ID, "select public.save_reservations($1::jsonb)", [
        JSON.stringify({
          environment_id: environmentId,
          teacher_id: teacherId,
          reservation_date: date,
          periods: [4, 5],
        }),
      ]),
    ).rejects.toThrow(/duplicate key|unique/i);

    const count = await db.query<{ total: number }>(
      "select count(*)::int as total from public.environment_reservations where environment_id = $1 and reservation_date = $2",
      [environmentId, date],
    );
    expect(count.rows[0].total).toBe(2);
  });

  it("cancelar continua funcionando depois de o ambiente ser desativado", async () => {
    const maria = await teacherIdByFunctionalId("FUNC-1");
    const biblioteca = await db.query<{ id: string }>(
      "select id from public.environments where name = 'Biblioteca'",
    );
    const environmentId = biblioteca.rows[0].id;
    const date = futureWeekday(12);

    const inserted = await runAs<{ id: string }>(
      ADMIN_ID,
      `insert into public.environment_reservations
         (environment_id, teacher_id, reservation_date, period)
       values ($1, $2, $3, 1)
       returning id`,
      [environmentId, maria, date],
    );

    await db.query(
      "update public.environments set status = 'inactive' where id = $1",
      [environmentId],
    );

    await runAs(
      ADMIN_ID,
      `update public.environment_reservations
       set status = 'cancelled', cancelled_at = now()
       where id = $1`,
      [inserted.rows[0].id],
    );

    const cancelled = await db.query<{ status: string }>(
      "select status from public.environment_reservations where id = $1",
      [inserted.rows[0].id],
    );
    expect(cancelled.rows[0].status).toBe("cancelled");

    await db.query(
      "update public.environments set status = 'active' where id = $1",
      [environmentId],
    );
  });
});
