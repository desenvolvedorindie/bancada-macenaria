/** Utilitários para sincronizar aba e sub-estado ativo na URL do navegador (query string). */

export function getUrlParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get(key);
  } catch {
    return null;
  }
}

export function setUrlParams(updates: Record<string, string | null | undefined>): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === undefined || v === '') {
        url.searchParams.delete(k);
      } else {
        url.searchParams.set(k, v);
      }
    }
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignora falhas de history em ambientes restritos
  }
}
