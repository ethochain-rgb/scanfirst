# ScanFirst

**Scan a Solana token before you buy it.** Point your phone at a token QR code (or paste a mint or a token link) and ScanFirst tells you, in plain language, what the on-chain data says: mint and freeze authority, liquidity, pool age, holder concentration and the sell pressure in the latest trades. Then sign the scan with your wallet through Mobile Wallet Adapter, and let your phone watch the token in the background and notify you if its reserve drains or its price moves sharply after you checked.

Track: **Seeker Mobile Apps** · CoinGecko API x Superteam "Long Tail" Solana hackathon
Team: [@EthoChain](https://x.com/EthoChain)
**Built on 15 Dec 2026 during the hackathon**, from the official `expo-kit-minimal` Solana Mobile template (`npx solana-mobile@latest create`).

**Download the APK:** [ScanFirst v1.0.0 (GitHub release)](https://github.com/ethochain-rgb/scanfirst/releases/tag/v1.0.0) · arm64-v8a and x86_64 · Android 7.0+

| Home | Report | Checks and wallet | Watchlist |
|---|---|---|---|
| ![Home](docs/screens/1-home.png) | ![Report](docs/screens/2-report.png) | ![Checks](docs/screens/3-checks.png) | ![Watchlist](docs/screens/4-watchlist.png) |

<sub>Screens rendered from this repo's React Native code at 390x844 (react-native-web preview, live CoinGecko data through the proxy) on 15 Dec 2026. The wallet flow runs only in the Android app; the demo video shows it on Android with the Fake Wallet.</sub>

## Why a phone

The moment you need this is the moment someone shows you a token: a QR on a slide, a link in a group chat, a code on a screen at an event. ScanFirst opens the camera, reads the code, and answers before you open a swap. After that the phone does what a browser tab can't: it keeps watching the token in the background and taps you with a notification if something changes.

- **Camera**: reads token QR codes, Solana Pay requests (`spl-token=`) and links from pump.fun, GeckoTerminal, Jupiter, Solscan and similar.
- **Background checks and local notifications**: watched tokens are re-checked by Android WorkManager (about every 15 minutes when the OS allows) and a notification fires when a limit is crossed. Tapping it opens a fresh scan.
- **Haptics** for the verdict, **clipboard** paste, and the Android **share sheet** for a scan summary.
- **Mobile Wallet Adapter** for connect and sign.

## How Coingecko API is used

CoinGecko on-chain data (network `solana`) is the whole report. Every check in the app shows the endpoint and field it came from.

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/{mint}/info` | `mint_authority`, `freeze_authority`, `is_honeypot`, `holders.count`, `holders.distribution_percentage.top_10`, `developer_holding_percentage`, `gt_score`, image |
| `/onchain/networks/solana/tokens/{mint}` | price, FDV, `total_reserve_in_usd`, `volume_usd.h24` |
| `/onchain/networks/solana/tokens/{mint}/pools` | top pools: `reserve_in_usd` (liquidity), `pool_created_at` (age), DEX |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | largest holders and their labels (LP, exchange) |
| `/onchain/networks/solana/pools/{pool}/trades?token={mint}` | latest trades in the main pool: sell share of USD volume, unique wallets, time window |
| `/onchain/simple/networks/solana/token_price/{mints}` | watchlist checks (price and reserve) behind the background alerts |
| `/onchain/networks/solana/trending_pools` and `/new_pools` | the Trending and Just launched lists on the home screen |

Rules (all in [`server/scan.js`](server/scan.js), unit tested): mint or freeze authority on is a red flag, or a warning for tokens listed on CoinGecko (stablecoins and issuer managed tokens keep them by design); pool liquidity under $10K is a red flag and under $50K a warning; oldest pool under 24 hours is a red flag and under 7 days a warning; top 10 wallets above 50% is a red flag and above 30% a warning; sells above 70% of recent USD volume is a red flag and above 55% a warning; a developer wallet above 5% is a warning. Two or more red flags read **High risk**, one red flag or three warnings read **Caution**.

Data is attributed as "On-chain data Powered by CoinGecko API" next to every data block, linked to CoinGecko, following the [attribution guide](https://cg-brand.framer.website/resources/attribution-guide).

**No API key ships in the APK.** The app calls a small proxy in [`server/`](server) (Node, no dependencies). Only the proxy holds the key, from the `COINGECKO_API_KEY` environment variable. It caches responses (60 s for scans, 30 s for prices) and rate limits by IP.

## How Solana Mobile is used

- Scaffolded with `npx solana-mobile@latest create` from the official **expo-kit-minimal** template, which wires Mobile Wallet Adapter through `@solana-mobile/seeker-connect-react-native` and `@solana/kit`.
- **Connect**: the wallet bar on the home screen and the report's sign button open the MWA wallet chooser (Phantom, Solflare, Seed Vault on Seeker, or the Fake Wallet).
- **Sign**: *Sign scan* asks the wallet to sign (`signMessages`) a plain text attestation of the scan: token, verdict, each check's result, the data timestamp, the source and the signer. The app keeps the signature in a local history, with a *Copy proof* button (message plus signature) so anyone can verify it later. When the phone can check the Ed25519 signature against the wallet's key, the badge reads *Signed and verified on this phone*.
- **Optional devnet receipt**: *Save on devnet* sends a Memo program transaction (`signAndSendTransactions`) that writes the verdict and the start of the attestation signature on devnet. A one tap devnet airdrop covers the fee.
- Wallet actions run on **devnet**; token data is Solana **mainnet** via CoinGecko.

## Setup

Requirements: Node 20+, JDK 17, Android SDK (platform 36, build tools 36).

```bash
git clone https://github.com/ethochain-rgb/scanfirst && cd scanfirst
npm install
npm test                         # app unit tests (vitest)
(cd server && npm test)          # proxy rule tests (node:test)
```

### 1. Run the proxy

```bash
cp .env.example server/.env      # fill COINGECKO_API_KEY locally, never commit it
cd server && set -a && . ./.env && set +a && node index.js
curl localhost:8787/healthz
```

Deploy on Render with [`render.yaml`](render.yaml) (root dir `server`, start command `node index.js`, health check `/healthz`) and set `COINGECKO_API_KEY` in the Render dashboard. Endpoints: `/healthz`, `/api/scan/:mint`, `/api/prices?mints=a,b`, `/api/discover?list=trending|new`.

### 2. Build the APK

The proxy URL is baked in at build time from `EXPO_PUBLIC_PROXY_URL` (and can be changed later in the app under Watchlist, Server).

```bash
keytool -genkeypair -keystore ~/scanfirst.jks -alias scanfirst -keyalg RSA -keysize 2048 -validity 10000
EXPO_PUBLIC_PROXY_URL=https://your-proxy.onrender.com \
SCANFIRST_KEYSTORE=~/scanfirst.jks SCANFIRST_KEYSTORE_PASSWORD=... \
SCANFIRST_KEY_ALIAS=scanfirst SCANFIRST_KEY_PASSWORD=... \
./scripts/build-apk.sh           # -> release/scanfirst.apk (arm64-v8a + x86_64)
```

For development: `npx expo run:android` with a device or emulator and the [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet).

## Honest limits

- The checks read CoinGecko's index. Very new tokens can show "Holder data not indexed yet", and the top 10 share can include pool and exchange wallets (labels are shown when CoinGecko has them).
- Sell pressure is measured over the main pool's latest 300 trades, which can cover a few minutes on a busy pool or many hours on a quiet one. The window is always shown.
- Background checks run when Android allows (about every 15 minutes at best, less on battery saver). Use *Check now* for an instant check.
- The proxy runs on a free Render instance, so the first request after a quiet period can take about 30 seconds.
- These are checks on public data, not financial advice.

## License

MIT for ScanFirst's code (see [LICENSE](LICENSE)). The starting template is Apache 2.0, from Solana Mobile ([LICENSE-template-apache-2.0](LICENSE-template-apache-2.0)).
