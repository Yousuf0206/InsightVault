// T104: "Available offline" marker on downloaded pieces (US10 scenario 1).
import { AppText, useTheme } from '@/components';

import { isPremiumNow, usePremium } from '../purchases/entitlements';
import { useDownloads } from './downloads';

export function OfflineBadge({ pieceId }: { pieceId: string }) {
  const { colors } = useTheme();
  const { items } = useDownloads();
  const premium = usePremium();
  if (!items.has(pieceId) || !isPremiumNow(premium)) return null;
  return (
    <AppText
      variant="caption"
      style={{ color: colors.success }}
      accessibilityLabel="Available offline"
    >
      ✓ Available offline
    </AppText>
  );
}
