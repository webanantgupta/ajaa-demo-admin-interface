import type { Paginated } from './types';
import { api } from './api';

/** Most rows an export will load (100 per request). */
const EXPORT_LIMIT = 5000;

/** Loads every page of a list endpoint with the same filters, for CSV exports. */
export async function fetchAllPages<T>(
  path: string,
  query: Record<string, string | number | undefined>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; rows.length < EXPORT_LIMIT; page++) {
    const res = await api<Paginated<T>>(path, { query: { ...query, page, pageSize: 100 } });
    rows.push(...res.items);
    if (res.items.length < 100 || rows.length >= res.total) break;
  }
  return rows;
}
