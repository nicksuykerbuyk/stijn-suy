/** /build.txt: commit van deze build (Cloudflare Workers Builds). De automatische klikronde wacht hierop. */
declare const __BUILD_ID__: string;
export const prerender = true;
export const GET = () =>
  new Response(`${__BUILD_ID__}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
