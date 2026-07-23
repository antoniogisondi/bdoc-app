import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'it.bdoc.app',
  appName: 'B.Doc',
  // Il guscio web buildato da Vite: login, discovery del tenant, ponte nativo.
  webDir: 'dist',

  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },

  server: {
    /*
     * Esplicito e NON lasciato al default: da questo dipende l'`Origin` che la
     * WebView invia (`https://localhost`), e quell'origin deve combaciare con
     * l'allowlist CORS di AppController::cors() su bdotdoc. Se cambia qui senza
     * cambiare là, il login smette di ricevere il cookie di sessione.
     *
     * Va sotto `server`, non sotto `android`: messo altrove verrebbe ignorato
     * in silenzio e l'origin tornerebbe al default.
     */
    androidScheme: 'https',
  },

  ios: {
    // Su iOS l'origin è `capacitor://localhost` (anch'esso in allowlist).
    // I documenti aperti dalla WebView devono poter essere salvati e condivisi
    // con le app di sistema.
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
