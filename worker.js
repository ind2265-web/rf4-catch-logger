/**
 * RF4 조과 스냅 메모장 — Cloudflare Worker (정적 자산 서빙)
 *
 * wrangler.toml 의 [assets] directory = "." 설정으로 이 폴더의 정적 파일
 * (index.html, app.js, styles.css)을 HTTPS 주소(https://<이름>.<계정>.workers.dev)로 서빙한다.
 * 서버에는 어떤 조과 스냅도 저장하지 않는다 — 스냅은 사용자 브라우저의 localStorage 에만 남는다.
 *
 * 배포:
 *   npm install -g wrangler   (또는 npx wrangler)
 *   wrangler login
 *   wrangler deploy
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 루트(/) 요청은 index.html 로 보낸다.
    if (url.pathname === '/' || url.pathname === '') {
      const indexUrl = new URL('/index.html', url);
      const res = await env.ASSETS.fetch(new Request(indexUrl.toString(), request));
      return withSecurityHeaders(res);
    }

    const res = await env.ASSETS.fetch(request);
    return withSecurityHeaders(res);
  },
};

function withSecurityHeaders(res) {
  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Permissions-Policy', 'display-capture=(self)');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
