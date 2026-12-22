import { waitUntil } from '@vercel/functions';

/**
 * Fire-and-forget work that outlives the HTTP response. On Vercel this keeps the
 * function alive until the promise settles; on a normal Node server it just runs.
 */
export function background(task: Promise<unknown>) {
  waitUntil(task.catch(() => undefined));
}
