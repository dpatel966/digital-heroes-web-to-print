/**
 * Vercel Serverless Entry Point
 *
 * This file is the single Vercel function that handles all API traffic.
 * It imports the Express app without calling app.listen() — Vercel manages
 * the HTTP lifecycle.
 *
 * Local development still uses src/server.js (npm run dev).
 */

import { validateStartupEnv } from '../src/config/env.js';
import { buildApp } from '../src/app.js';

// Run env validation once at cold-start (logs path/name, never values).
validateStartupEnv();

// Build and export the Express app. Vercel wraps it via @vercel/node.
const app = buildApp();

export default app;
