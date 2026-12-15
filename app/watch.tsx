import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Attribution, Button, Card, Pill, s, Section, T } from '@/components/ui'
import { colors } from '@/constants/theme'
import { checkWatchlist, ensureAlertsReady, sendTestNotification } from '@/lib/alerts'
import { proxyBase, setProxyOverride } from '@/lib/api'
import { ago, short, usd } from '@/lib/format'
import { store } from '@/lib/store'
import type { Attestation, Watch } from '@/lib/types'

const change = (now?: number | null, base?: number | null) => (now != null && base ? ((now - base) / base) * 100 : null)

export default function WatchScreen() {
  const [watches, setWatches] = useState<Watch[]>([])
  const [atts, setAtts] = useState<Attestation[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [server, setServer] = useState('')
  useEffect(() => { proxyBase().then(setServer) }, [])
  const reload = useCallback(() => {
    store.watches().then(setWatches)
    store.attestations().then(setAtts)
  }, [])
  useFocusEffect(reload)

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.pad}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <T color={colors.accent}>Back</T>
        </Pressable>
        <T size={24} medium>Watchlist</T>
        <T muted>Checked in the background about every 15 minutes, when Android allows it. You get a notification when a token crosses its limits.</T>
        <View style={s.row}>
          <Button
            title="Check now"
            style={{ flex: 1 }}
            onPress={async () => {
              try {
                const r = await checkWatchlist()
                setMsg('Checked ' + r.checked + ' token' + (r.checked === 1 ? '' : 's') + ', ' + r.alerts + ' alert' + (r.alerts === 1 ? '' : 's') + ' sent.')
              } catch (e) {
                setMsg((e as Error).message)
              }
              reload()
            }}
          />
          <Button kind="ghost" title="Test alert" style={{ flex: 1 }} onPress={async () => { await ensureAlertsReady(); await sendTestNotification() }} />
        </View>
        {msg ? <T size={13} muted>{msg}</T> : null}
        {!watches.length ? <Card><T muted>Nothing watched yet. Scan a token and tap Watch this token.</T></Card> : null}
        {watches.map((w) => {
          const lc = change(w.lastReserveUsd, w.baseReserveUsd)
          const pc = change(w.lastPriceUsd, w.basePriceUsd)
          return (
            <Card key={w.mint}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Pressable onPress={() => router.push({ pathname: '/report/[mint]', params: { mint: w.mint } })}>
                  <T medium>{w.symbol}</T>
                  <T size={12} mono muted>{short(w.mint, 6)}</T>
                </Pressable>
                <Pressable onPress={async () => { await store.removeWatch(w.mint); reload() }}>
                  <T size={13} color={colors.muted}>Remove</T>
                </Pressable>
              </View>
              <T size={13} muted>Alert if reserve falls {w.liquidityDropPct}% or price moves {w.priceMovePct}%</T>
              <T size={13}>Reserve {usd(w.lastReserveUsd ?? w.baseReserveUsd)}{lc != null ? ' (' + (lc > 0 ? '+' : '') + lc.toFixed(1) + '% since scan)' : ''}</T>
              <T size={13}>Price {usd(w.lastPriceUsd ?? w.basePriceUsd)}{pc != null ? ' (' + (pc > 0 ? '+' : '') + pc.toFixed(1) + '% since scan)' : ''}</T>
              <T size={12} muted>{w.lastCheckedAt ? 'Last checked ' + ago(w.lastCheckedAt) : 'Not checked yet'}{w.lastAlertAt ? '  ·  alerted ' + ago(w.lastAlertAt) : ''}</T>
            </Card>
          )
        })}
        {watches.length ? <Attribution /> : null}
        {atts.length ? (
          <Section title="Signed scans">
            {atts.slice(0, 10).map((a) => (
              <Card key={a.signature} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T medium>{a.symbol || short(a.mint)}</T>
                  <Pill label={a.verdict} color={colors.info} />
                </View>
                <T size={12} muted>Signed {ago(a.signedAt)} by {short(a.wallet)}{a.memoTx ? '  ·  devnet receipt saved' : ''}</T>
              </Card>
            ))}
          </Section>
        ) : null}
        <Section title="Server">
          <Card style={{ gap: 10 }}>
            <T size={13} muted>ScanFirst reads CoinGecko data through its own proxy, so no API key ships in the app. Change this only if you run your own proxy.</T>
            <TextInput value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} style={s.input} placeholderTextColor={colors.faint} />
            <View style={s.row}>
              <Button kind="ghost" title="Save" style={{ flex: 1 }} onPress={async () => { await setProxyOverride(server); setMsg('Server saved.') }} />
              <Button kind="ghost" title="Reset" style={{ flex: 1 }} onPress={async () => { await setProxyOverride(null); setServer(await proxyBase()) }} />
            </View>
          </Card>
        </Section>
      </ScrollView>
    </SafeAreaView>
  )
}
