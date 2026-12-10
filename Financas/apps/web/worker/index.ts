/**
 * Worker do front na Cloudflare. Faz em produção o papel do proxy do Vite (ADR 0006): o navegador
 * fala só com o domínio do front, e as chamadas a `/api/*` são repassadas à API no Render. Assim o
 * cookie de sessão é do domínio do front, sem CORS nem cookie de terceiros.
 *
 * - `/api/auth/*` mantém o prefixo, porque o Better Auth em produção responde em `/api/auth` (ADR 0013).
 * - `/api/*` perde o `/api`, como no proxy do Vite.
 * - O resto é servido pelos assets estáticos (`wrangler.jsonc`), com fallback da SPA.
 */

interface Env {
  /** Endereço da API, sem barra no final. Definido em `vars` no `wrangler.jsonc`. */
  API_URL: string;
  ASSETS: { fetch(requisicao: Request): Promise<Response> };
}

export default {
  async fetch(requisicao: Request, env: Env): Promise<Response> {
    const url = new URL(requisicao.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(requisicao);

    const caminho = url.pathname.startsWith('/api/auth/') ? url.pathname : url.pathname.slice('/api'.length);
    const destino = new URL(`${caminho}${url.search}`, env.API_URL);

    const cabecalhos = new Headers(requisicao.headers);
    cabecalhos.delete('host');
    // A API vê o IP de quem usa o app, e não o da Cloudflare.
    const ip = requisicao.headers.get('cf-connecting-ip');
    if (ip) cabecalhos.set('x-forwarded-for', ip);

    // `redirect: 'manual'` devolve os redirecionamentos (ex.: login com Google) ao navegador, em vez
    // de segui-los aqui, e o `Set-Cookie` da API chega intacto.
    return fetch(destino, {
      method: requisicao.method,
      headers: cabecalhos,
      body: requisicao.body,
      redirect: 'manual',
    });
  },
};
