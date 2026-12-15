import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import type { CallbackItem, PersonRef } from '@/lib/types';
import { toast } from '@/stores/toast-store';

/** Representatives with their open request count; one click assigns (or moves) the request. */
export function AssignList({ request, onDone }: { request: CallbackItem; onDone: () => void }) {
  const qc = useQueryClient();
  const people = useQuery({ queryKey: ['callbacks', 'assignees'], queryFn: () => api<(PersonRef & { open: number })[]>('/callbacks/assignees') });
  const assign = useMutation({
    mutationFn: (userId: string) => api(`/callbacks/${request.id}/assign`, { method: 'POST', body: { userId, expectedAssigneeId: request.assignee?.id ?? null } }),
    onSuccess: () => {
      toast.success('Call back assigned.');
      onDone();
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      onDone();
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['callbacks'] }),
  });
  if (people.isPending) return <p className="py-3 text-sm text-muted">Loading…</p>;
  if (people.isError) return <p className="py-3 text-sm text-danger">{errorMessage(people.error)}</p>;
  return (
    <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">
      {people.data.length === 0 && <li className="p-3 text-sm text-muted">No active representatives. Give someone the Sales role.</li>}
      {people.data.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            disabled={assign.isPending || p.id === request.assignee?.id}
            onClick={() => assign.mutate(p.id)}
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-surface-muted disabled:opacity-50"
          >
            <span>{p.fullName}</span>
            <span className="text-xs text-muted">{p.open} open</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
