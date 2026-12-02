// T105: manage downloads — what's on the device, how much space it uses, remove one or all
// (US10 scenario 5).
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing } from '@/components';
import {
  loadDownloads,
  removeAllDownloads,
  removeDownload,
  useDownloads,
} from '@/features/offline/downloads';
import { isPremiumNow, usePremium } from '@/features/purchases/entitlements';

const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`;

export default function DownloadsScreen() {
  const { items } = useDownloads();
  const premium = usePremium();
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    void loadDownloads().catch(() => undefined);
  }, []);

  const list = [...items.values()];
  const total = list.reduce((sum, d) => sum + d.bytes, 0);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Downloads' }} />
      {Platform.OS === 'web' ? (
        <AppText muted>Downloads are available in the iOS and Android apps.</AppText>
      ) : !isPremiumNow(premium) ? (
        <AppText muted>
          Downloading pieces for offline use is part of Premium. Your saves stay in the Stash either
          way.
        </AppText>
      ) : list.length === 0 ? (
        <AppText muted>
          No downloads yet. Open a piece and tap “Download for offline” to read and listen without a
          connection.
        </AppText>
      ) : (
        <>
          <AppText>
            {list.length} {list.length === 1 ? 'piece' : 'pieces'} · {mb(total)} on this device
          </AppText>
          {list.map((d) => (
            <Card key={d.pieceId}>
              <AppText variant="heading">{d.title}</AppText>
              <AppText variant="caption" muted>
                {d.audioUri ? 'Text and audio' : 'Text'} · {mb(d.bytes)}
              </AppText>
              <Button
                label="Remove"
                variant="ghost"
                accessibilityLabel={`Remove download of ${d.title}`}
                onPress={() => void removeDownload(d.pieceId)}
              />
            </Card>
          ))}
          <View style={{ gap: spacing.sm }}>
            {confirmAll ? (
              <>
                <AppText>Remove all downloads? Your saves stay in the Stash.</AppText>
                <Button
                  label="Remove all"
                  onPress={() => {
                    setConfirmAll(false);
                    void removeAllDownloads();
                  }}
                />
                <Button label="Cancel" variant="ghost" onPress={() => setConfirmAll(false)} />
              </>
            ) : (
              <Button
                label="Remove all downloads"
                variant="secondary"
                onPress={() => setConfirmAll(true)}
              />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
