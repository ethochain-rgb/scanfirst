import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Attribution, Button, Card, Pill, s, Section, T } from '@/components/ui'
import { WalletBar } from '@/components/wallet-bar'
import { colors, verdictColor } from '@/constants/theme'
import { api } from '@/lib/api'
import { ago, short, usd } from '@/lib/format'
import { parseScanned } from '@/lib/qr'
import { store } from '@/lib/store'
import type { HistoryItem } from '@/lib/types'

export default function Home() {
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [list, setList] = useState<'trending' | 'new'>('trending')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const discover = useQuery({ queryKey: ['discover', list], queryFn: () => api.discover(list), staleTime: 60e3 })

  useFocusEffect(useCallback(() => { store.history().then(setHistory) }, []))

  const go = (raw: string) => {
    const p = parseScanned(raw)
    if (!p) return setErr('No Solana token address found in that text.')
    setErr(null)
    router.push({ pathname: '/report/[mint]', params: { mint: p.mint } })
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4, paddingTop: 6 }}>
          <T size={26} medium>ScanFirst</T>
          <T muted>Scan a Solana token before you buy it.</T>
        </View>

        <Card style={{ gap: 12 }}>
          <Button title="Scan a QR code" onPress={() => router.push('/scan')} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Paste a mint address or token link"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={s.input}
            onSubmitEditing={() => go(text)}
          />
          <View style={s.row}>
            <Button kind="ghost" title="Paste" style={{ flex: 1 }} onPress={async () => { const c = await Clipboard.getString(); setText(c); go(c) }} />
            <Button kind="ghost" title="Check" style={{ flex: 1 }} onPress={() => go(text)} />
          </View>
          {err ? <T size={13} color={colors.risk}>{err}</T> : null}
        </Card>

        <WalletBar />

        <Button kind="ghost" title="Watchlist and alerts" onPress={() => router.push('/watch')} />

        {history.length ? (
          <Section title="Your recent scans">
            {history.slice(0, 5).map((h) => (
              <Pressable key={h.mint} onPress={() => go(h.mint)}>
                <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <T medium>{h.symbol || short(h.mint)}</T>
                    <T size={12} muted>{ago(h.checkedAt)}</T>
                  </View>
                  <Pill label={h.verdict} color={verdictColor(h.verdict)} />
                </Card>
              </Pressable>
            ))}
          </Section>
        ) : null}

        <Section
          title={list === 'trending' ? 'Trending on Solana, 1h' : 'Just launched on Solana'}
          right={
            <Pressable onPress={() => setList(list === 'trending' ? 'new' : 'trending')}>
              <T size={13} color={colors.accent}>{list === 'trending' ? 'Show new' : 'Show trending'}</T>
            </Pressable>
          }
        >
          {discover.isLoading ? <T muted size={13}>Loading. The first request can take up to 30 seconds while the server wakes.</T> : null}
          {discover.error ? <T size={13} color={colors.risk}>{String((discover.error as Error).message)}</T> : null}
          {(discover.data?.items || []).slice(0, 8).map((i) => (
            <Pressable key={i.mint} onPress={() => go(i.mint)}>
              <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 }}>
                <View style={{ flex: 1 }}>
                  <T medium numberOfLines={1}>{i.name}</T>
                  <T size={12} muted>{i.dex}  ·  liquidity {usd(i.reserveUsd)}  ·  {ago(i.createdAt)}</T>
                </View>
                <T size={13} color={colors.accent}>Scan</T>
              </Card>
            </Pressable>
          ))}
          <Attribution />
        </Section>
        <T size={12} muted>ScanFirst shows checks, not advice. Built by @EthoChain for the CoinGecko x Superteam Long Tail hackathon.</T>
      </ScrollView>
    </SafeAreaView>
  )
}
