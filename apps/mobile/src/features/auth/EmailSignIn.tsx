// T089: email → 6-digit code form. No password (US8 scenario 4).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing, useTheme } from '@/components';

import { NameInput as TextField } from '../stash/collections/NameInput';
import { AuthError, type LinkOutcome } from './account';
import { isValidCode, isValidEmail, sendEmailCode, verifyEmailCode, type EmailFlow } from './email';

export function EmailSignIn({ onDone }: { onDone: (outcome: LinkOutcome) => void }) {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [flow, setFlow] = useState<EmailFlow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof AuthError || e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <AppText variant="heading">Continue with email</AppText>
      {flow === null ? (
        <>
          <AppText muted>We’ll email you a 6-digit code. No password needed.</AppText>
          <TextField
            label="Email address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
            style={styles.field}
          />
          <Button
            label="Send code"
            loading={busy}
            disabled={!isValidEmail(email)}
            onPress={() => run(async () => setFlow(await sendEmailCode(email)))}
          />
        </>
      ) : (
        <>
          <AppText muted>Enter the code we sent to {email.trim()}.</AppText>
          <TextField
            label="6-digit code"
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            style={styles.field}
          />
          <Button
            label="Verify"
            loading={busy}
            disabled={!isValidCode(code)}
            onPress={() => run(async () => onDone(await verifyEmailCode(email, code, flow)))}
          />
          <View style={styles.row}>
            <Button
              label="Send a new code"
              variant="ghost"
              disabled={busy}
              onPress={() => run(async () => setFlow(await sendEmailCode(email)))}
            />
            <Button
              label="Change email"
              variant="ghost"
              disabled={busy}
              onPress={() => {
                setFlow(null);
                setCode('');
              }}
            />
          </View>
        </>
      )}
      {error ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  field: { flex: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
