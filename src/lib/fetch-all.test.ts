import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from './fetch-all';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('./api', () => ({ api: apiMock }));

const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: from + i }));
beforeEach(() => apiMock.mockReset());

describe('fetchAllPages', () => {
  it('loads every page until a short page arrives', async () => {
    apiMock
      .mockResolvedValueOnce({ items: rows(100), total: 250, page: 1, pageSize: 100 })
      .mockResolvedValueOnce({ items: rows(100, 100), total: 250, page: 2, pageSize: 100 })
      .mockResolvedValueOnce({ items: rows(50, 200), total: 250, page: 3, pageSize: 100 });
    const all = await fetchAllPages('/leads', { status: 'new' });
    expect(all).toHaveLength(250);
    expect(apiMock).toHaveBeenCalledTimes(3);
    expect(apiMock.mock.calls[2]![1].query).toEqual({ status: 'new', page: 3, pageSize: 100 });
  });

  it('returns an empty list when nothing matches', async () => {
    apiMock.mockResolvedValueOnce({ items: [], total: 0, page: 1, pageSize: 100 });
    expect(await fetchAllPages('/leads', {})).toEqual([]);
    expect(apiMock).toHaveBeenCalledTimes(1);
  });

  it('stops once total is reached even when the last page is full', async () => {
    apiMock.mockResolvedValueOnce({ items: rows(100), total: 100, page: 1, pageSize: 100 });
    expect(await fetchAllPages('/leads', {})).toHaveLength(100);
    expect(apiMock).toHaveBeenCalledTimes(1);
  });

  it('never loads more than the 5000-row export limit', async () => {
    let page = 0;
    apiMock.mockImplementation(async () => {
      page += 1;
      return { items: rows(100, (page - 1) * 100), total: 1_000_000, page, pageSize: 100 };
    });
    expect(await fetchAllPages('/leads', {})).toHaveLength(5000);
  });
});
