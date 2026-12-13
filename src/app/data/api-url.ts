/**
 * Joins the configured ProductAPI base URL with a contract path, tolerating a
 * trailing slash in configuration.
 */
export function apiUrl(baseUrl: string, path: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;

  return `${base}${suffix}`;
}
