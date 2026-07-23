import type { ResolvedTenant } from './config';

export interface LoginResult {
  ok: boolean;
  /** Percorso del portale da aprire (`/dashboard` o `/client_portal`). */
  redirect?: string;
  error?: string;
}

/**
 * Login sull'istanza dello studio.
 *
 * ⚠️ Due vincoli non negoziabili, entrambi imposti dal server:
 *
 * 1. `credentials: 'include'` — senza, il cookie di sessione restituito viene
 *    scartato e la WebView si aprirebbe sloggata pur avendo "fatto login".
 *
 * 2. Corpo `application/x-www-form-urlencoded` e nessun header custom: così la
 *    richiesta resta una "simple request" e NON scatena la preflight CORS. Il
 *    Router di bdotdoc conosce solo GET e POST, quindi una OPTIONS cadrebbe su
 *    un 404 e il browser bloccherebbe tutto. Non usare JSON qui.
 */
export async function login(
  resolved: ResolvedTenant,
  email: string,
  password: string,
): Promise<LoginResult> {
  const base = (resolved.baseUrl ?? `https://${resolved.tenant}.bdoc.it`).replace(/\/+$/, '');

  const body = new URLSearchParams({
    email,
    password,
    role: resolved.role,
  });

  const response = await fetch(`${base}/api/app/login`, {
    method: 'POST',
    credentials: 'include',
    body,
  });

  const data = (await response.json().catch(() => ({}))) as LoginResult;

  if (!response.ok || !data.ok) {
    return { ok: false, error: data.error ?? 'Accesso non riuscito.' };
  }

  return { ok: true, redirect: data.redirect };
}
