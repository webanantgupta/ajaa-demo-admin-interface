import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { CellText } from '@/components/data/cell-text';
import type { Column } from '@/components/data/data-table';
import { StatusPill } from '@/components/data/status-pill';
import { Button } from '@/components/ui/button';
import { clientKeyHeaders } from '@/lib/client-key';
import { formatDateTime, formatListDate } from '@/lib/format';
import type { Lead } from '@/lib/types';
import { hasPermission, useSessionStore } from '@/stores/session-store';
import { toast } from '@/stores/toast-store';
import { leadTitle, statusInfo } from './lead-labels';

/* What the Leads and Career leads lists share. */

export const leadColumn: Column<Lead> = {
  id: 'lead',
  header: 'Lead',
  cell: (l) => (
    <div className="flex min-w-0 flex-col">
      <Link to={`/leads/${l.id}`} className="font-semibold text-primary hover:underline">
        <CellText value={leadTitle(l)} limit="name" />
      </Link>
      <span className="text-xs text-muted">
        {l.displayNumber}
        {l.submissions > 1 && ` · ${l.submissions}× enquired`}
      </span>
    </div>
  ),
};

export const contactColumn: Column<Lead> = {
  id: 'contact',
  header: 'Contact',
  cell: (l) => (
    <div className="flex flex-col text-sm">
      <CellText value={l.email} limit="email" />
      <span className="text-xs text-muted">{l.phone ?? '—'}</span>
    </div>
  ),
};

export const ownerColumn: Column<Lead> = { id: 'owner', header: 'Owner', cell: (l) => <CellText value={l.owner?.fullName} limit="name" /> };

export const statusColumn: Column<Lead> = {
  id: 'status',
  header: 'Status',
  cell: (l) => <StatusPill tone={statusInfo(l.status).tone}>{statusInfo(l.status).label}</StatusPill>,
};

export const enquiredColumn = (header: string): Column<Lead> => ({
  id: 'created',
  header,
  cell: (l) => (
    <span
      className="flex flex-col text-sm whitespace-nowrap"
      title={l.submissions > 1 ? `Latest ${formatDateTime(l.lastSubmittedAt)} · first ${formatDateTime(l.createdAt)}` : formatDateTime(l.createdAt)}
    >
      {formatListDate(l.lastSubmittedAt)}
      {l.submissions > 1 && <span className="text-xs text-muted">first {formatListDate(l.createdAt)}</span>}
    </span>
  ),
});

/** Downloads every lead matching the list's filters; only for those who may export. */
export function ExportLeadsButton({ query, filename }: { query: Record<string, string | undefined>; filename: string }) {
  const canExport = hasPermission(useSessionStore((s) => s.me), 'leads.export');
  const [exporting, setExporting] = useState(false);

  async function exportCsv() {
    setExporting(true);
    try {
      const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])));
      const res = await fetch(`/api/v1/leads/export.csv?${params}`, { credentials: 'same-origin', headers: clientKeyHeaders() });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('The export failed. Try again.');
    } finally {
      setExporting(false);
    }
  }

  if (!canExport) return null;
  return (
    <Button variant="outline" onClick={() => void exportCsv()} disabled={exporting}>
      {exporting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
      Export CSV
    </Button>
  );
}
