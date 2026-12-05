import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const migrationsDir = fileURLToPath(
  new URL('../../migrations/', import.meta.url)
);

try {
  const files = (await readdir(migrationsDir))
    .filter(file => /^\d+_[a-z0-9_-]+\.sql$/i.test(file))
    .sort();

  for (const file of files) {
    const version = file.replace(/\.sql$/i, '');

    const table = await pool.query(
      "SELECT to_regclass('public.schema_migrations') AS name"
    );

    if (table.rows[0].name) {
      const applied = await pool.query(
        'SELECT 1 FROM schema_migrations WHERE version = $1',
        [version]
      );

      if (applied.rowCount > 0) {
        console.log(`Omitida: ${version} (ya aplicada).`);
        continue;
      }
    }

    const sql = await readFile(join(migrationsDir, file), 'utf8');
    await pool.query(sql);
    console.log(`Aplicada: ${version}`);
  }
} catch (err) {
  console.error('Error en migraciones:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
