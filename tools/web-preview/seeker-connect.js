// Stub used only by the README screenshot preview (SCANFIRST_WEB_PREVIEW=1, web platform).
// The Android app uses the real @solana-mobile/seeker-connect-react-native (Mobile Wallet Adapter).
module.exports = {
  SeekerConnect: {
    configure: async () => {},
    restore: async () => null,
    connect: async () => { throw new Error('Wallet connect runs in the Android app') },
    disconnect: async () => {},
    signIn: async () => { throw new Error('Wallet sign in runs in the Android app') },
    signMessages: async () => { throw new Error('Signing runs in the Android app') },
    signAndSendTransactions: async () => { throw new Error('Signing runs in the Android app') },
  },
}
