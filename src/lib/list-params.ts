import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/**
 * List-screen state kept in the URL (`?q=&status=a,b&page=2&size=25`), so filters survive a
 * reload and can be linked to. Changing anything but the page returns to page 1.
 */
export function useListParams(defaultSize = 10) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = Number(params.get('size')) || defaultSize;
  const [search, setSearch] = useState(q);

  const update = (changes: Record<string, string | string[] | number | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      const value = Array.isArray(v) ? v.join(',') : v === null ? '' : String(v);
      if (value) next.set(k, value);
      else next.delete(k);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Search as the user types, after a short pause.
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => update({ q: search.trim() }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return {
    params,
    q,
    page,
    pageSize,
    search,
    setSearch,
    update,
    /** A comma-separated multi-value parameter. */
    list: (key: string) => (params.get(key) ?? '').split(',').filter(Boolean),
  };
}
