/**
 * Aplica as migrações SQL pendentes em um banco PostgreSQL do Supabase.
 *
 * Uso (a senha nunca fica no repositório):
 *   DATABASE_URL="postgresql://postgres:SENHA@db.<ref>.supabase.co:5432/postgres" \
 *     node scripts/apply-migrations.mjs
 *
 * As migrações são executadas em ordem e registradas em
 * `public.schema_migrations`. Cada arquivo roda dentro de uma transação, então
 * uma falha não deixa o schema pela metade.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("Defina DATABASE_URL com a connection string do projeto.");
  process.exit(1);
}

const migrationsDir = path.resolve(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "supabase",
  "migrations",
);

const files = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const client = new Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
console.log("Conectado ao banco.");

await client.query(`
  create table if not exists public.schema_migrations (
    version text primary key,
    applied_at timestamptz not null default now()
  )
`);

const applied = await client.query("select version from public.schema_migrations");
const appliedVersions = new Set(applied.rows.map((row) => row.version));

let executed = 0;

for (const file of files) {
  if (appliedVersions.has(file)) {
    console.log(`Já aplicada: ${file}`);
    continue;
  }

  const sql = readFileSync(path.join(migrationsDir, file), "utf8");

  await client.query("begin");
  try {
    await client.query(sql);
    await client.query(
      "insert into public.schema_migrations (version) values ($1)",
      [file],
    );
    await client.query("commit");
    executed += 1;
    console.log(`Migração aplicada: ${file}`);
  } catch (error) {
    await client.query("rollback");
    console.error(`Falha em ${file}:`, error.message);
    if (error.position) {
      const lines = sql.split("\n");
      const offset = Number(error.position);
      let acc = 0;
      for (let i = 0; i < lines.length; i += 1) {
        acc += lines[i].length + 1;
        if (acc >= offset) {
          console.error(`Linha aproximada ${i + 1}: ${lines[i]}`);
          break;
        }
      }
    }
    await client.end();
    process.exit(1);
  }
}

console.log(
  executed === 0
    ? "Nenhuma migração pendente."
    : `${executed} migração(ões) aplicada(s).`,
);

const tables = await client.query(`
  select table_name
  from information_schema.tables
  where table_schema = 'public'
  order by table_name
`);

const policies = await client.query("select count(*)::int as total from pg_policy");

const settings = await client.query(`
  select school_name, days_per_week, periods_per_day, lesson_minutes
  from public.school_settings
  where id = 1
`);

console.log("Tabelas:", tables.rows.map((row) => row.table_name).join(", "));
console.log(`Políticas RLS: ${policies.rows[0].total}`);
console.log("Configuração inicial:", settings.rows[0] ?? "(ausente)");

await client.end();
