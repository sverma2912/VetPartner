import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { useOidcSignIn } from '@/auth/oidc';
import { AppText, Button, Screen } from '@/components/kit';
import { isMockIssuer, isOidcConfigured } from '@/config';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function SignInScreen() {
  const theme = useTheme();
  const { signInDemo } = useAuth();
  const [startingDemo, setStartingDemo] = useState(false);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: theme.primarySoft }]}>
          <AppText style={styles.logoText}>🐾</AppText>
        </View>
        <AppText variant="title" accessibilityRole="header">
          PawPortal
        </AppText>
        <AppText muted style={styles.center}>
          Your pets, their appointments and reminders, in one place.
        </AppText>
      </View>

      <View style={styles.actions}>
        {isOidcConfigured ? (
          <>
            <OidcButton />
            {isMockIssuer ? (
              <AppText variant="caption" muted style={styles.center}>
                Uses the demo sign-in provider built into the mock API (OAuth 2.0 + PKCE).
              </AppText>
            ) : null}
          </>
        ) : (
          <AppText variant="caption" muted style={styles.center}>
            Clinic account sign-in (OAuth 2.0 + PKCE) is switched off until an identity provider
            is set in .env. See .env.example.
          </AppText>
        )}
        <Button
          testID="demo-sign-in"
          title="Try the demo"
          variant={isOidcConfigured ? 'secondary' : 'primary'}
          loading={startingDemo}
          onPress={() => {
            setStartingDemo(true);
            void signInDemo();
          }}
        />
      </View>
    </Screen>
  );
}

/** Separate component so the OIDC hooks only run when a provider is configured. */
function OidcButton() {
  const theme = useTheme();
  const { signInWithSession } = useAuth();
  const { ready, busy, error, signIn } = useOidcSignIn((session) => void signInWithSession(session));

  return (
    <View style={styles.oidc}>
      <Button
        title="Sign in with your clinic account"
        disabled={!ready}
        loading={busy}
        onPress={() => void signIn()}
      />
      {error ? (
        <AppText variant="caption" color={theme.danger} accessibilityRole="alert" style={styles.center}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  logo: { width: 96, height: 96, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 48, lineHeight: 60 },
  center: { textAlign: 'center' },
  actions: { gap: Spacing.three, paddingBottom: Spacing.four },
  oidc: { gap: Spacing.two },
});
