// T103/T104: Download / Downloading n% / Available offline, for one piece. Premium only; free
// users see what downloads are and a link to Premium (FR-044). Never shown on web.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { AppText, Button, spacing, Tag, useTheme } from '@/components';

import { isPremiumNow, usePremium } from '../purchases/entitlements';
import { DownloadError, downloadPiece, removeDownload, useDownloads } from './downloads';

export function DownloadButton({ pieceId, title }: { pieceId: string; title: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { items, active } = useDownloads();
  const premium = usePremium();
  const [error, setError] = useState<string | null>(null);

  if (Platform.OS === 'web') return null;
  const progress = active.get(pieceId);
  const downloaded = items.has(pieceId);

  if (!isPremiumNow(premium)) {
    return (
      <Button
        label="Download for offline (Premium)"
        variant="ghost"
        icon="cloud-download-outline"
        accessibilityHint="Shows what Premium includes"
        onPress={() => router.push('/paywall?source=download')}
      />
    );
  }

  return (
    <View style={{ gap: spacing.xs }}>
      {progress !== undefined ? (
        <Button
          label={`Downloading… ${Math.round(progress * 100)}%`}
          variant="secondary"
          disabled
          accessibilityLabel={`Downloading ${title}, ${Math.round(progress * 100)} percent`}
        />
      ) : downloaded ? (
        <>
          <Tag label="Available offline" tone="success" icon="cloud-done-outline" />
          <Button
            label="Remove download"
            variant="ghost"
            icon="trash-outline"
            accessibilityLabel={`Remove download of ${title}`}
            onPress={() => void removeDownload(pieceId)}
          />
        </>
      ) : (
        <Button
          label="Download for offline"
          variant="secondary"
          icon="cloud-download-outline"
          accessibilityLabel={`Download ${title} for offline use`}
          onPress={() => {
            setError(null);
            downloadPiece(pieceId).catch((e) =>
              setError(e instanceof DownloadError ? e.message : 'The download failed.'),
            );
          }}
        />
      )}
      {error ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
