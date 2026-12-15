import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { toast } from '@/stores/toast-store';

/** Sends leads to the CRM in the background: everything waiting, the failed ones again, or picked leads. */
export function useTransferLeads(onStarted?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { scope: 'pending' | 'failed' } | { ids: string[] }) => api<{ queued: number }>('/automation/crm/transfer', { method: 'POST', body }),
    onSuccess: ({ queued }) => {
      if (queued) toast.success(queued === 1 ? 'The lead is being sent to the CRM.' : `${queued} leads are being sent to the CRM.`);
      else toast.success('There is nothing to send.');
      onStarted?.();
      const refresh = () => {
        for (const key of ['leads', 'lead', 'crm']) void qc.invalidateQueries({ queryKey: [key] });
      };
      refresh();
      // The transfer runs on the server: look again once a short one will have finished.
      setTimeout(refresh, 4000);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
