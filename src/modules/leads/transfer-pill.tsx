import { StatusPill } from '@/components/data/status-pill';
import { formatDateTime } from '@/lib/format';
import type { LeadTransfer } from '@/lib/types';
import { TRANSFER_STATUS } from './lead-labels';

/** "Sent", "Failed"…; the reason or the time sent is the tooltip. */
export function TransferPill({ transfer }: { transfer: LeadTransfer | null }) {
  const info = TRANSFER_STATUS[transfer?.status ?? 'none'];
  const title = transfer?.error ?? (transfer?.sentAt ? `Sent ${formatDateTime(transfer.sentAt)}` : undefined);
  return (
    <span title={title}>
      <StatusPill tone={info.tone}>{info.label}</StatusPill>
    </span>
  );
}
