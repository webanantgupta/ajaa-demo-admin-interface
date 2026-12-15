import type { PillTone } from '@/components/data/status-pill';
import type { CallbackStatus } from '@/lib/types';

export const CALLBACK_STATUS: Record<CallbackStatus, { label: string; tone: PillTone }> = {
  pending: { label: 'Pending', tone: 'red' },
  assigned: { label: 'Assigned', tone: 'blue' },
  in_progress: { label: 'In progress', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  not_reachable: { label: 'Not reachable', tone: 'grey' },
};
