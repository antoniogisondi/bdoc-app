import { Preferences } from '@capacitor/preferences';
import { API_BASE, type ResolvedTenant, type Role } from './config';

const STORAGE_KEY = 'bdoc.tenant';

/**
 * Discovery del tenant: dall'email si ricava lo studio e il ruolo.
 *
 * ⚠️ Dipende da un endpoint su bdotdoc che NON esiste ancora
 * (`POST /api/app/resolve`). Vedi ARCHITETTURA.md §1.
 *
 * L'endpoint deve rispondere in modo UNIFORME anche per email sconosciute: una
 * risposta diversa direbbe a un estraneo quali indirizzi sono registrati, e su
 * quali studi.
 */
export async function resolveTenant(email: string): Promise<ResolvedTenant | null> {
  /*
   * Modalità di prova, per far girare l'app finché l'endpoint non esiste.
   * Si attiva SOLO passando la variabile al build:
   *
   *   VITE_MOCK_TENANT=studiorossi:staff npm run build && npx cap sync
   *
   * Senza quella variabile il ramo non entra nemmeno nel bundle: non può
   * finire per sbaglio in una release.
   */
  const mock = import.meta.env.VITE_MOCK_TENANT as string | undefined;

  if (mock) {
    const [tenant, role] = mock.split(':');

    return tenant && isRole(role) ? { tenant, role } : null;
  }

  /*
   * Form-encoded e nessun header custom, come per il login: così la richiesta
   * resta una "simple request" e NON scatena la preflight CORS. Con JSON il
   * browser manderebbe prima una OPTIONS, che il Router di bdotdoc non gestisce
   * (solo GET e POST) → 404 → fetch bloccata, e nell'app si vedrebbe soltanto
   * "Connessione non riuscita".
   */
  const response = await fetch(`${API_BASE}/api/app/resolve`, {
    method: 'POST',
    body: new URLSearchParams({ email }),
  });

  if (!response.ok) {
    // 404/401 = email non associata a nessuno studio. Non si distingue dal
    // chiamante: il messaggio all'utente è sempre lo stesso.
    return null;
  }

  const data = (await response.json()) as {
    ok?: boolean;
    tenant?: string;
    role?: string;
    base_url?: string;
  };

  if (!data.ok || !data.tenant || !isRole(data.role)) {
    return null;
  }

  return { tenant: data.tenant, role: data.role, baseUrl: data.base_url };
}

function isRole(value: unknown): value is Role {
  return value === 'client' || value === 'staff';
}

/**
 * Il tenant risolto si ricorda, così ai lanci successivi si va dritti al
 * portale: chiedere l'email a ogni apertura vanificherebbe l'app.
 * Su iOS finisce nel Keychain, su Android nell'EncryptedSharedPreferences.
 */
export async function rememberTenant(resolved: ResolvedTenant): Promise<void> {
  await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(resolved) });
}

export async function recallTenant(): Promise<ResolvedTenant | null> {
  const { value } = await Preferences.get({ key: STORAGE_KEY });

  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as Partial<ResolvedTenant>;

    return parsed.tenant && isRole(parsed.role)
      ? { tenant: parsed.tenant, role: parsed.role }
      : null;
  } catch {
    // Valore corrotto: si riparte dal login invece di bloccare l'app.
    return null;
  }
}

export async function forgetTenant(): Promise<void> {
  await Preferences.remove({ key: STORAGE_KEY });
}
