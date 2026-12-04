// T104: "Available offline" marker on downloaded pieces (US10 scenario 1).
import { Tag } from '@/components';

import { isPremiumNow, usePremium } from '../purchases/entitlements';
import { useDownloads } from './downloads';

export function OfflineBadge({ pieceId }: { pieceId: string }) {
  const { items } = useDownloads();
  const premium = usePremium();
  if (!items.has(pieceId) || !isPremiumNow(premium)) return null;
  return <Tag label="Available offline" tone="success" icon="cloud-done-outline" />;
}
