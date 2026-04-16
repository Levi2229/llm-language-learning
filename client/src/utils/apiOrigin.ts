/**
 * Base URL for API requests. Empty means same-origin relative paths.
 *
 * When you open the dev server by LAN IP (e.g. http://192.168.x.x:5173), some setups
 * mishandle proxied POST bodies; the API server already listens on 0.0.0.0:8787 with CORS,
 * so we call it directly from the browser in that case.
 *
 * Override anytime: VITE_API_BASE_URL=http://192.168.1.10:8787
 */
export function getApiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  if (typeof fromEnv === "string" && fromEnv.trim()) {
    return fromEnv.trim().replace(/\/$/, "");
  }

  if (typeof window === "undefined") return "";

  const { protocol, hostname, port } = window.location;
  const loopback = hostname === "localhost" || hostname === "127.0.0.1";
  if (loopback) return "";
  if (port === "8787") return "";

  const splitDevServer =
    import.meta.env.DEV || port === "4173" /* vite preview default */;
  if (!splitDevServer) return "";

  return `${protocol}//${hostname}:8787`;
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const p = path.startsWith("/") ? path : `/${path}`;
  return base ? `${base}${p}` : p;
}
