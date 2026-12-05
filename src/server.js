import { app } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';

const server = app.listen(env.API_PORT, env.API_HOST, () => {
  console.log(`Pulso de Fe API escuchando en http://${env.API_HOST}:${env.API_PORT}`);
});

async function shutdown(signal) {
  console.log(`${signal}: cerrando API...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
