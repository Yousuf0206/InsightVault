// T107: reminder time and the daily / streak toggles (FR-047, US11 scenarios 1 and 6). Settings
// apply to all of the user's devices. Trial-ending reminders have no toggle: they are always sent
// during a trial so nobody is charged by surprise (Principle IV).
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Switch, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing, useTheme } from '@/components';
import {
  hasNotificationPermission,
  registerPushDevice,
  requestNotificationPermission,
} from '@/services/notifications';
import { formatTime, shiftTime } from '@/features/settings/time';
import { supabase } from '@/services/supabase';

interface Settings {
  daily_enabled: boolean;
  streak_enabled: boolean;
  reminder_time: string; // HH:MM
  reminder_time_set: boolean;
}

const STEP_MINUTES = 15;

export default function NotificationSettingsScreen() {
  const { colors } = useTheme();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [permission, setPermission] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setPermission(await hasNotificationPermission());
    const { data, error: e } = await supabase.rpc('get_notification_settings');
    if (e || !data) setError('We couldn’t load your reminder settings. Check your connection.');
    else setSettings(data as unknown as Settings);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next); // optimistic
    setSaving(true);
    const { data, error: e } = await supabase.rpc('set_notification_settings', {
      p_daily_enabled: next.daily_enabled,
      p_streak_enabled: next.streak_enabled,
      p_reminder_time: next.reminder_time,
    });
    setSaving(false);
    if (e || !data) {
      setSettings(settings);
      setError('We couldn’t save that. Please try again.');
    } else setSettings(data as unknown as Settings);
  };

  const enable = async () => {
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      setPermission(true);
      void registerPushDevice();
      // First time: save the suggested time so the user sees exactly what will happen.
      if (settings && !settings.reminder_time_set) void save({});
    } else if (result === 'denied') {
      await Linking.openSettings();
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Notifications' }} />
      {Platform.OS === 'web' ? (
        <AppText muted>Reminders are available in the iOS and Android apps.</AppText>
      ) : permission === false ? (
        <Card>
          <AppText variant="heading">Notifications are off</AppText>
          <AppText muted>Turn them on to get your daily reminder at a time that suits you.</AppText>
          <Button label="Turn on notifications" onPress={() => void enable()} />
        </Card>
      ) : null}

      {error ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}

      {!settings ? (
        error ? (
          <Button label="Try again" onPress={() => void load()} />
        ) : (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading settings" />
        )
      ) : (
        <>
          <Card>
            <ToggleRow
              label="Daily reminder"
              detail="One reminder a day, at your time. Skipped once you’ve done today’s session."
              value={settings.daily_enabled}
              onChange={(v) => void save({ daily_enabled: v })}
            />
            {settings.daily_enabled ? (
              <View style={styles.time}>
                <AppText variant="label">Reminder time</AppText>
                <View style={styles.stepper}>
                  <Button
                    label="−"
                    variant="secondary"
                    accessibilityLabel={`Earlier by ${STEP_MINUTES} minutes`}
                    onPress={() =>
                      void save({ reminder_time: shiftTime(settings.reminder_time, -STEP_MINUTES) })
                    }
                  />
                  <AppText
                    variant="heading"
                    accessibilityLiveRegion="polite"
                    accessibilityLabel={`Reminder at ${formatTime(settings.reminder_time)}`}
                    style={styles.timeText}
                  >
                    {formatTime(settings.reminder_time)}
                  </AppText>
                  <Button
                    label="+"
                    variant="secondary"
                    accessibilityLabel={`Later by ${STEP_MINUTES} minutes`}
                    onPress={() =>
                      void save({ reminder_time: shiftTime(settings.reminder_time, STEP_MINUTES) })
                    }
                  />
                </View>
                {!settings.reminder_time_set ? (
                  <AppText variant="caption" muted>
                    Suggested from when you did your first session.
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </Card>
          <Card>
            <ToggleRow
              label="Streak reminder"
              detail="A gentle note in the evening if your streak is still open that day."
              value={settings.streak_enabled}
              onChange={(v) => void save({ streak_enabled: v })}
            />
          </Card>
          <AppText variant="caption" muted>
            You’ll never get more than 2 notifications a day. During a free trial we always remind
            you 2 days and 1 day before the first charge, so there are no surprises.
          </AppText>
          {saving ? (
            <AppText variant="caption" muted>
              Saving…
            </AppText>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function ToggleRow(props: {
  label: string;
  detail: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label">{props.label}</AppText>
        <AppText variant="caption" muted>
          {props.detail}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={props.label}
        accessibilityHint={props.detail}
        value={props.value}
        onValueChange={props.onChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  time: { gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  timeText: { minWidth: 96, textAlign: 'center' },
});
