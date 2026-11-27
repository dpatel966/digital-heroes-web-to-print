import { env, validateStartupEnv } from './config/env.js';
import { buildApp } from './app.js';

function start() {
  validateStartupEnv();
  const app = buildApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Digital Heroes Express Backend running at http://localhost:${env.port}`);
  });
}

start();
