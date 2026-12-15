import { useQuery } from '@tanstack/react-query'
import { View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Button, Card, T } from '@/components/ui'
import { colors } from '@/constants/theme'
import { short } from '@/lib/format'

export function useDevnetBalance() {
  const { account, client } = useSeekerWallet()
  return useQuery({
    enabled: !!account,
    queryKey: ['balance', account?.address],
    queryFn: async () => Number((await client.rpc.getBalance(account!.address).send()).value) / 1e9,
  })
}

export function WalletBar() {
  const { account, connect, disconnect } = useSeekerWallet()
  const bal = useDevnetBalance()
  if (!account) {
    return (
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <T medium>Wallet</T>
          <T size={13} muted>Connect to sign your scans. Devnet, nothing is spent.</T>
        </View>
        <Button title="Connect" onPress={() => connect()} />
      </Card>
    )
  }
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <T medium numberOfLines={1}>{account.label && account.label !== account.address ? account.label : 'Connected'}</T>
        <T size={12} mono muted numberOfLines={1}>{short(account.address, 4)}  ·  {bal.data != null ? bal.data.toFixed(3) + ' SOL devnet' : '...'}</T>
      </View>
      <Button kind="ghost" title="Disconnect" onPress={() => disconnect()} style={{ height: 38, paddingHorizontal: 12 }} />
    </Card>
  )
}

export const walletColors = colors
