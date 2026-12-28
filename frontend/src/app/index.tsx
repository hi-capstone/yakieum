import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

// 화면 이동 테스트 전용. 실제 인증이나 역할별 접근 권한 검사는 수행하지 않는다.
const destinations = [
  { href: '/login', label: '로그인' },
  { href: '/signup', label: '회원가입' },
  { href: '/patient-home', label: '환자 홈' },
  { href: '/guardian-home', label: '보호자 홈' },
] as const;

export default function Index() {
  const theme = useTheme();

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title" accessibilityRole="header">
          약이음
        </ThemedText>
        <ThemedText themeColor="textSecondary">화면 이동 테스트</ThemedText>
        {destinations.map(({ href, label }) => (
          <Link key={href} href={href} asChild>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
              ]}>
              <ThemedText>{label}</ThemedText>
            </Pressable>
          </Link>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 },
  button: { alignItems: 'center', padding: 16, borderRadius: 12 },
});
