import './style.css';
import { portalUrl, type ResolvedTenant } from './config';
import { forgetTenant, recallTenant, rememberTenant, resolveTenant } from './tenant';
import { login } from './auth';

const form = document.querySelector<HTMLFormElement>('#login')!;
const emailInput = document.querySelector<HTMLInputElement>('#email')!;
const passwordInput = document.querySelector<HTMLInputElement>('#password')!;
const button = document.querySelector<HTMLButtonElement>('#submit')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;

/**
 * Apre il portale, già autenticato dal cookie di sessione ottenuto col login.
 *
 * ⚠️ Nota sul ponte nativo: navigando su un dominio remoto i plugin Capacitor
 * NON sono disponibili in quelle pagine — il bridge è iniettato solo nel guscio
 * locale. Le funzioni native (push, biometria, salvataggio file) vivono quindi
 * qui, prima e attorno al portale.
 */
function openPortal(url: string): void {
  window.location.href = url;
}

function setStatus(message: string, kind: 'info' | 'error' = 'info'): void {
  status.textContent = message;
  status.dataset.kind = kind;
}

/** Al lancio, se lo studio è già noto si mostra solo la password. */
async function boot(): Promise<void> {
  const remembered = await recallTenant();

  if (remembered) {
    emailInput.value = '';
    setStatus(`Studio: ${remembered.tenant}`);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    setStatus('Inserisci email e password.', 'error');
    return;
  }

  button.disabled = true;

  try {
    // 1) Di quale studio è questa email?
    setStatus('Cerco il tuo studio…');

    let resolved: ResolvedTenant | null = await resolveTenant(email);

    if (!resolved) {
      // Messaggio unico: non si rivela se l'email esiste né presso chi.
      setStatus(
        'Non riesco ad associare questa email a uno studio. Controlla l’indirizzo o contatta il tuo studio.',
        'error',
      );
      return;
    }

    // 2) Login sull'istanza dello studio: la risposta porta il cookie.
    setStatus('Accesso in corso…');

    const result = await login(resolved, email, password);

    if (!result.ok) {
      setStatus(result.error ?? 'Accesso non riuscito.', 'error');
      return;
    }

    // 3) Si ricorda lo studio solo DOPO un accesso riuscito: memorizzarlo prima
    //    significherebbe fissare un tenant sbagliato per un refuso nell'email.
    await rememberTenant(resolved);

    const base = (resolved.baseUrl ?? portalUrl(resolved)).replace(/\/+$/, '');
    openPortal(result.redirect ? `${base}${result.redirect}` : portalUrl(resolved));
  } catch (error) {
    /*
     * Si mostra l'errore VERO, non un messaggio generico: in una WebView le
     * cause plausibili sono diverse (CORS, DNS, TLS, rete assente) e producono
     * tutte la stessa `TypeError: Failed to fetch`. Senza il dettaglio si
     * finisce a indovinare — che è esattamente come ci siamo impantanati.
     */
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);

    console.error('[bdoc] login fallito', error);
    setStatus(`Connessione non riuscita — ${detail}`, 'error');
  } finally {
    button.disabled = false;
  }
});

document.querySelector<HTMLButtonElement>('#reset')!.addEventListener('click', async () => {
  await forgetTenant();
  setStatus('Studio dimenticato: al prossimo accesso ti verrà richiesta l’email.');
});

void boot();
