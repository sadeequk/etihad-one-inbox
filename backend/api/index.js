// Vercel entry: serves the compiled Nest app (dist/) as one serverless function.
import { createApp } from '../dist/src/server.js';

let handler;

export default async function vercelHandler(req, res) {
  if (!handler) {
    const app = await createApp();
    await app.init();
    handler = app.getHttpAdapter().getInstance();
  }
  return handler(req, res);
}
