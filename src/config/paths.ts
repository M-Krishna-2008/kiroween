/**
 * Normalize a Vite base path so it always starts and ends with `/`
 * (for example `/` at domain root or `/kiroween/` on project GitHub Pages).
 */
export function normalizeBasePath(rawBase?: string): string {
  const trimmed = (rawBase ?? '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const cleaned = trimmed.replace(/^\/+|\/+$/g, '');
  return cleaned ? `/${cleaned}/` : '/';
}

export const BASE_PATH = normalizeBasePath(import.meta.env.BASE_URL);

/** Prefix a root-relative public asset URL with the configured Vite base path. */
export function withBase(assetPath: string): string {
  if (!assetPath) return BASE_PATH;
  if (/^(?:[a-z]+:)?\/\//i.test(assetPath) || assetPath.startsWith('data:')) {
    return assetPath;
  }
  const clean = assetPath.replace(/^\/+/, '');
  return `${BASE_PATH}${clean}`;
}

/** Strip the configured base prefix so route checks match `/` and `/404` consistently. */
export function stripBase(pathname: string, base: string = BASE_PATH): string {
  const normalizedBase = normalizeBasePath(base);
  const path = pathname || '/';
  let stripped = path;

  if (normalizedBase !== '/') {
    const baseNoTrail = normalizedBase.slice(0, -1);
    if (path === baseNoTrail || path === normalizedBase) {
      stripped = '/';
    } else if (path.startsWith(normalizedBase)) {
      stripped = `/${path.slice(normalizedBase.length)}`;
    }
  }

  if (stripped === '/index.html') return '/';
  return stripped || '/';
}

/** Build a browser URL path for an internal app route under the configured base. */
export function toAppPath(route: string, base: string = BASE_PATH): string {
  const normalizedBase = normalizeBasePath(base);
  const cleanRoute = route.replace(/^\/+/, '');
  return cleanRoute ? `${normalizedBase}${cleanRoute}` : normalizedBase;
}
