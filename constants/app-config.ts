import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// The proxy base URL is baked in at build time from EXPO_PUBLIC_PROXY_URL (see scripts/build-apk.sh).
// The app never holds a CoinGecko key; it only talks to this proxy.
const PROXY = (process.env.EXPO_PUBLIC_PROXY_URL || 'https://scanfirst-ethochain.onrender.com').replace(/\/+$/, '')

export class AppConfig {
  static proxyUrl: string = PROXY
  // Wallet actions (sign in, sign attestation, memo receipt) run on devnet. Token data is Solana mainnet, via CoinGecko.
  static cluster: SolanaCluster = createSolanaDevnet({ url: 'https://api.devnet.solana.com' })
  static identity: DappIdentity = { name: 'ScanFirst', uri: 'https://github.com/ethochain-rgb/scanfirst' }
  static attributionUrl = 'https://www.coingecko.com/en/api?utm_source=scanfirst&utm_medium=referral'
}
