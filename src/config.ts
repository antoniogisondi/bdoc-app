/**
 * Configurazione degli endpoint.
 *
 * `API_BASE` è l'host CENTRALE (non quello di un singolo studio): è lì che vive
 * il discovery, perché al momento del login non sappiamo ancora quale sia il
 * tenant dell'utente — è esattamente ciò che stiamo chiedendo.
 */
export const API_BASE = 'https://api.bdoc.it';

/** Dominio base dei tenant: ogni studio è <slug>.bdoc.it */
export const TENANT_BASE_DOMAIN = 'bdoc.it';

/**
 * Percorso del portale in base al ruolo. Sono due aree diverse della stessa
 * applicazione, con login separati: mandare un cliente sul login dello staff
 * (o viceversa) produce un "credenziali errate" incomprensibile.
 */
export const PORTAL_PATH: Record<Role, string> = {
  client: '/client_portal',
  staff: '/dashboard',
};

export type Role = 'client' | 'staff';

export interface ResolvedTenant {
  tenant: string;
  role: Role;
  /**
   * URL dell'istanza, così com'è registrata nel control plane. È il server a
   * dirlo: ricostruirlo come `<tenant>.<dominio>` funzionerebbe finché tutte le
   * istanze seguono quello schema, e si romperebbe in silenzio alla prima con
   * un dominio proprio.
   */
  baseUrl?: string;
}

/** URL del portale per un tenant e un ruolo. */
export function portalUrl(resolved: ResolvedTenant): string {
  const base =
    resolved.baseUrl?.replace(/\/+$/, '') ??
    `https://${resolved.tenant}.${TENANT_BASE_DOMAIN}`;

  return `${base}${PORTAL_PATH[resolved.role]}`;
}
