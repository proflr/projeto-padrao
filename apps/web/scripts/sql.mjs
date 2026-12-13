/**
 * Executa uma consulta avulsa no banco do Supabase para inspeção.
 *
 * Uso:
 *   DATABASE_URL="postgresql://..." node scripts/sql.mjs "select now()"
 */
import { Client } from "pg";

const connectionString = process.env.DATABASE_URL;
const sql = process.argv.slice(2).join(" ").trim();

if (!connectionString) {
  console.error("Defina DATABASE_URL com a connection string do projeto.");
  process.exit(1);
}

if (!sql) {
  console.error('Informe a consulta. Ex.: node scripts/sql.mjs "select 1"');
  process.exit(1);
}

const client = new Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

try {
  const result = await client.query(sql);
  const results = Array.isArray(result) ? result : [result];

  results.forEach((item, index) => {
    if (!item.rows?.length) return;
    console.log(`#${index + 1}`, JSON.stringify(item.rows, null, 2));
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
