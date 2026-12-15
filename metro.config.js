const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
config.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

// README screenshot preview only: SCANFIRST_WEB_PREVIEW=1 npx expo export -p web
// swaps the Android-only native modules for stubs on the web platform. The APK never uses this.
if (process.env.SCANFIRST_WEB_PREVIEW === '1') {
  const stubs = {
    '@solana-mobile/seeker-connect-react-native': path.join(__dirname, 'tools/web-preview/seeker-connect.js'),
    '@react-native-clipboard/clipboard': path.join(__dirname, 'tools/web-preview/clipboard.js'),
  }
  const upstream = config.resolver.resolveRequest
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (platform === 'web' && stubs[moduleName]) return { type: 'sourceFile', filePath: stubs[moduleName] }
    return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform)
  }
}

module.exports = config
