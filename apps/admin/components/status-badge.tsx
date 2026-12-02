import type { ContentStatus } from '@insightvault/shared';

import { STATUS_LABELS } from '@/lib/content';

export function StatusBadge({ status, plain }: { status: ContentStatus; plain?: boolean }) {
  if (plain) return <>{STATUS_LABELS[status]}</>;
  return <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>;
}
