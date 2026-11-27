import { env, validateStartupEnv } from './config/env.js';
import { buildApp } from './app.js';

async function start() {
  validateStartupEnv();
  const app = await buildApp();
  await app.listen({ port: env.port, host: '0.0.0.0' });
  console.log(`Digital Heroes Fastify Backend running at http://localhost:${env.port}`);
}

start().catch((err) => {
  console.error('Failed to start Fastify backend:', err);
  process.exit(1);
});
