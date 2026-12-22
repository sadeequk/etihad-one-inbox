// Same-origin proxy to the NestJS API. BACKEND_URL is read at request time, so one build works
// locally, in Docker Compose and on any host without CORS setup.
const BACKEND_URL = () => (process.env.BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');

async function forward(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const incoming = new URL(request.url);
  const target = `${BACKEND_URL()}/${path.map(encodeURIComponent).join('/')}${incoming.search}`;

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'accept']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  try {
    const res = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: 'no-store',
    });
    const out = new Headers();
    for (const name of ['content-type', 'cache-control']) {
      const value = res.headers.get(name);
      if (value) out.set(name, value);
    }
    return new Response(res.body, { status: res.status, headers: out });
  } catch {
    return Response.json({ message: 'The API is not reachable. Is the backend running?' }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
