// Login con la GitHub App: el client_secret vive solo aquí (secret de Cloudflare), nunca en el navegador.
// /auth/login → github.com → /auth/callback → vuelve a la app con #gh_token=… (el fragmento no llega a ningún servidor)
interface Env { GITHUB_CLIENT_ID: string; GITHUB_CLIENT_SECRET: string; ASSETS: { fetch: typeof fetch } }

const cookie = (name: string, value: string, maxAge: number) => `${name}=${value}; Max-Age=${maxAge}; Path=/auth; HttpOnly; Secure; SameSite=Lax`

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    const redirect_uri = `${url.origin}/auth/callback`

    if (url.pathname === '/auth/login') {
      const state = crypto.randomUUID()
      const to = new URL('https://github.com/login/oauth/authorize')
      to.search = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri, state }).toString()
      return new Response(null, { status: 302, headers: { Location: to.href, 'Set-Cookie': cookie('gh_state', state, 600) } })
    }

    if (url.pathname === '/auth/callback') {
      const code = url.searchParams.get('code'), state = url.searchParams.get('state')
      if (!code || !state || !(req.headers.get('Cookie') ?? '').includes(`gh_state=${state}`)) return new Response('Login de GitHub inválido o caducado. Vuelve a intentarlo.', { status: 400 })
      const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri }),
      })
      const data = (await res.json()) as { access_token?: string; error_description?: string }
      if (!data.access_token) return new Response(`GitHub rechazó el login: ${data.error_description ?? res.status}`, { status: 400 })
      // shortcut: sin refresh token; si "Expire user authorization tokens" está activo (8 h) hay que iniciar sesión de nuevo
      return new Response(null, { status: 302, headers: { Location: `/#gh_token=${data.access_token}`, 'Set-Cookie': cookie('gh_state', '', 0) } })
    }

    return env.ASSETS.fetch(req)
  },
}
