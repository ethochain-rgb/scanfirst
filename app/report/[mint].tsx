import Clipboard from '@react-native-clipboard/clipboard'
import { getAddMemoInstruction } from '@solana-program/memo'
import { address as toAddress, getBase58Decoder, getPublicKeyFromAddress, lamports, signatureBytes, verifySignature } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, Share, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, Button, Card, Pill, s, Section, T } from '@/components/ui'
import { useDevnetBalance } from '@/components/wallet-bar'
import { colors, levelColor, verdictColor } from '@/constants/theme'
import { ensureAlertsReady } from '@/lib/alerts'
import { api } from '@/lib/api'
import { attestationMessage, extractSignature, memoText } from '@/lib/attest'
import { ageHours, short, usd } from '@/lib/format'
import { store } from '@/lib/store'
import type { Attestation, Report } from '@/lib/types'

export default function ReportScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  const q = useQuery({ queryKey: ['scan', mint], queryFn: () => api.scan(mint), retry: 1 })
  const r = q.data

  useEffect(() => {
    if (!r) return
    store.addHistory({ mint: r.mint, symbol: r.symbol, name: r.name, verdict: r.verdict, risks: r.risks, warns: r.warns, checkedAt: r.checkedAt })
    const type = r.verdict === 'High risk' ? Haptics.NotificationFeedbackType.Error : r.verdict === 'Caution' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success
    Haptics.notificationAsync(type).catch(() => {})
  }, [r])

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.pad}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <T color={colors.accent}>Back</T>
        </Pressable>
        {q.isLoading ? (
          <Card>
            <T medium>Checking {short(mint, 6)}</T>
            <T size={13} muted>Reading token security, pools, holders and the latest trades. The first request can take up to 30 seconds while the server wakes.</T>
          </Card>
        ) : null}
        {q.error ? (
          <Card>
            <T medium color={colors.risk}>Could not scan this token</T>
            <T size={13} muted>{String((q.error as Error).message)}</T>
            <Button kind="ghost" title="Try again" onPress={() => q.refetch()} />
          </Card>
        ) : null}
        {r ? <ReportBody r={r} onRescan={() => q.refetch()} /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function ReportBody({ r, onRescan }: { r: Report; onRescan: () => void }) {
  const vc = verdictColor(r.verdict)
  return (
    <>
      <View style={[s.row, { gap: 14 }]}>
        {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card }} /> : null}
        <View style={{ flex: 1 }}>
          <T size={22} medium numberOfLines={1}>{r.symbol || 'Unknown token'}</T>
          <Pressable onPress={() => Clipboard.setString(r.mint)}>
            <T size={12} mono muted>{short(r.mint, 8)}  ·  tap to copy</T>
          </Pressable>
        </View>
      </View>

      <Card style={{ borderColor: vc + '55', gap: 10 }}>
        <T size={13} muted>Verdict</T>
        <T size={28} medium color={vc}>{r.verdict}</T>
        <T muted>{r.risks} red flag{r.risks === 1 ? '' : 's'}, {r.warns} warning{r.warns === 1 ? '' : 's'}, from {r.checks.length} checks</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 4 }}>
          <Stat label="Price" value={usd(r.priceUsd)} />
          <Stat label="Pool liquidity" value={usd(r.poolLiquidityUsd)} />
          <Stat label="24h volume" value={usd(r.volume24hUsd)} />
          <Stat label="Holders" value={r.holdersCount ? r.holdersCount.toLocaleString('en-US') : 'n/a'} />
        </View>
        <Attribution checkedAt={r.checkedAt} />
      </Card>

      <Section title="Checks">
        {r.checks.map((c) => (
          <Card key={c.id} style={{ gap: 4 }}>
            <View style={[s.row, { alignItems: 'flex-start' }]}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: levelColor(c.level), marginTop: 8 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T medium>{c.title}</T>
                <T size={13} muted>{c.detail}</T>
                <T size={11} mono color={colors.faint}>{c.source}</T>
              </View>
            </View>
          </Card>
        ))}
      </Section>

      <WalletActions r={r} />

      <Section title="Top pools">
        {r.pools.slice(0, 3).map((p) => (
          <Card key={p.address} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T medium numberOfLines={1}>{p.name}</T>
              <T size={12} muted>{p.dex || 'dex'}  ·  {ageHours(p.ageHours)} old</T>
            </View>
            <T>{usd(p.reserveUsd)}</T>
          </Card>
        ))}
        {r.topHolders.length ? (
          <Card>
            <T medium>Largest holders</T>
            {r.topHolders.map((h) => (
              <View key={h.rank} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T size={13} muted>#{h.rank} {h.label || 'wallet'}</T>
                <T size={13}>{h.percentage != null ? h.percentage.toFixed(2) + '%' : 'n/a'}</T>
              </View>
            ))}
          </Card>
        ) : null}
        <Attribution checkedAt={r.checkedAt} />
      </Section>

      <View style={s.row}>
        <Button kind="ghost" title="Re-scan" style={{ flex: 1 }} onPress={onRescan} />
        <Button
          kind="ghost"
          title="Share"
          style={{ flex: 1 }}
          onPress={() =>
            Share.share({
              message: (r.symbol || 'Token') + ' on ScanFirst: ' + r.verdict + ' (' + r.risks + ' red flags, ' + r.warns + ' warnings)\n' + r.checks.map((c) => '- ' + c.title).join('\n') + '\n' + r.mint + '\nPowered by CoinGecko API. Not financial advice.',
            })
          }
        />
      </View>
      <Button kind="ghost" title="View token on GeckoTerminal" onPress={() => WebBrowser.openBrowserAsync('https://www.geckoterminal.com/solana/tokens/' + r.mint + '?utm_source=scanfirst&utm_medium=referral')} />
      <T size={12} muted>These checks describe on-chain data. They are not financial advice.</T>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T size={12} muted>{label}</T>
      <T medium>{value}</T>
    </View>
  )
}

function WalletActions({ r }: { r: Report }) {
  const { account, connect, signMessages, sendTransactions, client } = useSeekerWallet()
  const bal = useDevnetBalance()
  const [att, setAtt] = useState<Attestation | null>(null)
  const [verified, setVerified] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [watching, setWatching] = useState(false)

  useEffect(() => {
    store.watches().then((w) => setWatching(w.some((x) => x.mint === r.mint)))
  }, [r.mint])

  async function sign() {
    setMsg(null)
    const acct = account || (await connect())
    const text = attestationMessage(r, acct.address)
    const bytes = new TextEncoder().encode(text)
    const signed = await signMessages(bytes)
    const sig = extractSignature(signed, bytes)
    const b58 = getBase58Decoder().decode(sig)
    try {
      const key = await getPublicKeyFromAddress(toAddress(acct.address))
      setVerified(await verifySignature(key, signatureBytes(sig), bytes))
    } catch {
      setVerified(null)
    }
    const a: Attestation = { mint: r.mint, symbol: r.symbol || '', verdict: r.verdict, message: text, signature: b58, wallet: acct.address, signedAt: new Date().toISOString() }
    await store.addAttestation(a)
    setAtt(a)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }

  async function memo() {
    if (!att) return
    setMsg(null)
    try {
      const tx = await sendTransactions([getAddMemoInstruction({ memo: memoText(r, att.signature) })])
      await store.updateAttestation(att.signature, { memoTx: tx })
      setAtt({ ...att, memoTx: tx })
      bal.refetch()
    } catch (e) {
      setMsg('Receipt not sent: ' + (e as Error).message)
    }
  }

  async function airdrop() {
    if (!account) return
    setMsg(null)
    try {
      await client.rpc.requestAirdrop(account.address, lamports(1_000_000_000n)).send()
      setMsg('Requested 1 devnet SOL. It can take a few seconds to arrive.')
      setTimeout(() => bal.refetch(), 6000)
    } catch (e) {
      setMsg('Devnet faucet refused: ' + (e as Error).message + '. Try faucet.solana.com.')
    }
  }

  async function watch() {
    const granted = await ensureAlertsReady().catch(() => false)
    await store.upsertWatch({ mint: r.mint, symbol: r.symbol || short(r.mint), addedAt: new Date().toISOString(), basePriceUsd: r.priceUsd, baseReserveUsd: r.totalReserveUsd, priceMovePct: 20, liquidityDropPct: 30 })
    setWatching(true)
    setMsg(granted ? 'Watching. You get a notification if the token reserve drops 30% or the price moves 20% from this scan.' : 'Watching, but notifications are off. Turn them on in Android settings to get alerts.')
  }

  return (
    <Section title="Before you buy">
      <Card style={{ gap: 12 }}>
        <T medium>Sign this scan with your wallet</T>
        <T size={13} muted>Your wallet signs a short statement of what this scan found and when. It proves you checked first. Nothing is sent or spent.</T>
        {!att ? <Button title={account ? 'Sign scan' : 'Connect and sign'} onPress={sign} /> : null}
        {att ? (
          <View style={{ gap: 6 }}>
            <Pill label={verified ? 'Signed and verified on this phone' : 'Signed'} color={colors.ok} />
            <T size={12} mono muted selectable>{att.signature}</T>
            <View style={s.row}>
              <Button kind="ghost" title="Copy proof" style={{ flex: 1 }} onPress={() => Clipboard.setString(att.message + '\nSignature: ' + att.signature)} />
              {!att.memoTx ? <Button kind="ghost" title="Save on devnet" style={{ flex: 1 }} onPress={memo} /> : null}
            </View>
            {!att.memoTx && account && bal.data === 0 ? <Button kind="ghost" title="Get 1 devnet SOL for the fee" onPress={airdrop} /> : null}
            {att.memoTx ? (
              <Pressable onPress={() => WebBrowser.openBrowserAsync('https://explorer.solana.com/tx/' + att.memoTx + '?cluster=devnet')}>
                <T size={13} color={colors.accent}>Receipt on devnet: {short(att.memoTx, 8)}. Open in explorer</T>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Card>
      <Card style={{ gap: 12 }}>
        <T medium>Watch for changes</T>
        <T size={13} muted>Your phone checks this token in the background and notifies you if liquidity drops or the price moves sharply after your scan.</T>
        <Button kind={watching ? 'ghost' : 'primary'} title={watching ? 'Watching. Open watchlist' : 'Watch this token'} onPress={() => (watching ? router.push('/watch') : watch())} />
      </Card>
      {msg ? <T size={13} muted>{msg}</T> : null}
    </Section>
  )
}
