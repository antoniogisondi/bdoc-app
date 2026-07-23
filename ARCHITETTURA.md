# B.Doc App — architettura

App mobile **unica** (Android + iOS) per i due pubblici di B.Doc:

- **clienti dello studio** — consultano e scaricano i propri documenti;
- **staff dello studio** — carica, organizza e condivide.

Costruita con **Capacitor**: riusa il portale web di `bdotdoc`, che è già
responsive (breakpoint fino a 420px, `client-portal.css` dedicato), e ci aggiunge
attorno un guscio nativo con le funzioni che il web non può dare.

---

## 1. Il problema da risolvere per primo: quale studio?

`bdotdoc` è multi-tenant **per sottodominio**: ogni studio vive su
`<studio>.bdoc.it` (`TENANT_BASE_DOMAIN=bdoc.it`). Un'app sugli store è **una
sola**, installata da clienti di studi diversi: deve capire da sola dove mandare
l'utente.

Chiedere il sottodominio all'utente è da escludere: nessun cliente di un
commercialista sa cosa sia un sottodominio.

**Soluzione**: schermata di login nativa che manda l'email a un endpoint di
*discovery* centrale, il quale risponde con il tenant e il ruolo. È lo stesso
meccanismo del registro `demo_accounts` già usato dalla demo per instradare il
login, applicato alla produzione.

```
utente digita email  →  POST /api/app/resolve  (su api.bdoc.it)
                     ←  { tenant: "studiorossi", role: "client" | "staff" }
                     →  l'app carica https://studiorossi.bdoc.it/<portale giusto>
```

⚠️ **Dipendenza su `bdotdoc`**: questo endpoint **non esiste** e va costruito. È
il primo lavoro lato server. Deve rispondere in modo uniforme anche per email
sconosciute (nessuna enumerazione degli account: stessa risposta generica).

## 2. Autenticazione

`bdotdoc` autentica con **sessioni PHP e cookie**. Dentro una WebView funziona,
ma è fragile: iOS limita la durata dei cookie di terze parti e degli script, e
l'utente verrebbe sloggato di continuo — inaccettabile per un'app che si apre
dieci volte al giorno.

**Strategia**: token a lunga scadenza custodito nel portachiavi nativo
(`@capacitor/preferences` su Keychain/Keystore), che l'app scambia con una
sessione web all'apertura.

```
login nativo → token (lunga durata, revocabile) → salvato nel Keychain
apertura app → il token apre una sessione → WebView già autenticata
```

Anche questo richiede lavoro lato `bdotdoc`: emissione e verifica del token.
Non è aggirabile — vale in **qualunque** approccio, anche nativo puro.

## 3. Perché servono funzioni native (non è un vezzo)

Apple respinge i wrapper WebView senza valore aggiunto: **linea guida 4.2,
"Minimum Functionality"**. Un'app che si limita a mostrare un sito viene
rifiutata in review. Le funzioni native qui sotto non sono opzionali, sono la
condizione per essere pubblicati:

| Funzione | Plugin | Perché |
|---|---|---|
| Notifiche push | `@capacitor/push-notifications` | Nuovo documento condiviso, scadenza in arrivo. È il vero motivo per cui un cliente installa l'app |
| Login biometrico | plugin biometria | Face ID / impronta al posto della password a ogni apertura |
| Download e apertura file | `@capacitor/filesystem` | Salvare un PDF nei file del telefono, aprirlo con l'app di sistema |
| Scansione documenti | fotocamera | Lo staff fotografa un documento e lo carica: funzione che il web non ha |
| Archiviazione sicura | `@capacitor/preferences` | Token nel Keychain/Keystore, non nei cookie |

## 4. Struttura

```
bdoc-app/
├── src/            guscio web dell'app (login, scelta tenant, ponte nativo)
├── android/        progetto Android generato da Capacitor
├── ios/            progetto iOS generato da Capacitor (build solo su macOS)
└── capacitor.config.ts
```

Il guscio è una piccola app web locale: gestisce login, discovery del tenant e
integrazione nativa. Il resto — documenti, cartelle, portale — resta il web di
`bdotdoc` caricato nella WebView, così non si duplica logica già scritta e
testata.

## 5. Cosa serve per compilare

| Piattaforma | Requisiti | Su questo server |
|---|---|---|
| Web / guscio | Node 20+ | ✅ Node 24 |
| Android | JDK 17 + Android SDK | ❌ da installare |
| iOS | **macOS + Xcode** | ❌ **impossibile su Linux** |

Per iOS serve un Mac, oppure un servizio di build cloud (Codemagic, Ionic
Appflow). Non è una limitazione di Capacitor: è Apple che consente la
compilazione solo su macOS.

## 6. Ordine di lavoro consigliato

1. **Lato `bdotdoc`**: endpoint di discovery (`/api/app/resolve`) + emissione e
   verifica dei token. Senza questi, l'app non ha su cosa appoggiarsi.
2. **Guscio**: login, discovery, salvataggio del token, caricamento del portale.
3. **Android**: build, test su dispositivo, pubblicazione interna.
4. **Funzioni native**: push per prime — sono il valore vero per l'utente e la
   risposta alla linea guida 4.2.
5. **iOS**: build su Mac e submission.
