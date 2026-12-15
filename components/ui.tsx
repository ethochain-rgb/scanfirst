import * as WebBrowser from 'expo-web-browser'
import { PropsWithChildren, useState } from 'react'
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native'
import { AppConfig } from '@/constants/app-config'
import { colors, fonts } from '@/constants/theme'

export function T({ style, muted, medium, mono, size = 15, color, ...rest }: TextProps & { muted?: boolean; medium?: boolean; mono?: boolean; size?: number; color?: string }) {
  return (
    <Text
      {...rest}
      style={[
        { color: color || (muted ? colors.muted : colors.text), fontFamily: mono ? fonts.mono : medium ? fonts.medium : fonts.regular, fontSize: size, lineHeight: Math.round(size * 1.4) },
        style as StyleProp<TextStyle>,
      ]}
    />
  )
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.card, style]}>{children}</View>
}

export function Button({ title, onPress, kind = 'primary', disabled, style }: { title: string; onPress: () => unknown | Promise<unknown>; kind?: 'primary' | 'ghost'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={async () => {
        setBusy(true)
        try {
          await onPress()
        } finally {
          setBusy(false)
        }
      }}
      style={({ pressed }) => [s.btn, kind === 'ghost' ? s.ghost : s.primary, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      {busy ? <ActivityIndicator color={kind === 'ghost' ? colors.text : colors.bg} /> : <T medium color={kind === 'ghost' ? colors.text : colors.bg}>{title}</T>}
    </Pressable>
  )
}

export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[s.pill, { borderColor: color + '66', backgroundColor: color + '1A' }]}>
      <T size={12} medium color={color}>{label}</T>
    </View>
  )
}

export function Attribution({ checkedAt }: { checkedAt?: string }) {
  return (
    <Pressable onPress={() => WebBrowser.openBrowserAsync(AppConfig.attributionUrl)} style={{ paddingVertical: 8 }}>
      <T size={12} muted>
        On-chain data <T size={12} color={colors.accent}>Powered by CoinGecko API</T>
        {checkedAt ? '  ·  ' + new Date(checkedAt).toLocaleTimeString() : ''}
      </T>
    </Pressable>
  )
}

export function Section({ title, children, right }: PropsWithChildren<{ title: string; right?: React.ReactNode }>) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T size={13} muted style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>{title}</T>
        {right}
      </View>
      {children}
    </View>
  )
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 18, gap: 18, paddingBottom: 48 },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  btn: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primary: { backgroundColor: colors.accent },
  ghost: { backgroundColor: colors.cardStrong, borderColor: colors.border, borderWidth: 1 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { backgroundColor: colors.cardStrong, borderColor: colors.border, borderWidth: 1, borderRadius: 12, color: colors.text, fontFamily: fonts.mono, fontSize: 13, paddingHorizontal: 14, height: 48 },
})
