import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card, s, T } from '@/components/ui'
import { colors } from '@/constants/theme'
import { parseScanned } from '@/lib/qr'

export default function Scan() {
  const [perm, request] = useCameraPermissions()
  const [hint, setHint] = useState('Point the camera at a token QR code, a Solana Pay code or a token page link.')
  const done = useRef(false)

  if (!perm) return <View style={s.screen} />
  if (!perm.granted) {
    return (
      <SafeAreaView style={[s.screen, s.pad]}>
        <T size={22} medium>Camera access</T>
        <T muted>ScanFirst reads QR codes with the camera. Nothing is recorded or uploaded.</T>
        <Button title="Allow camera" onPress={() => request()} />
        <Button kind="ghost" title="Back" onPress={() => router.back()} />
      </SafeAreaView>
    )
  }
  return (
    <View style={s.screen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (done.current) return
          const p = parseScanned(data)
          if (!p) return setHint('That code has no Solana token address in it. Try another one.')
          done.current = true
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
          router.replace({ pathname: '/report/[mint]', params: { mint: p.mint, via: p.via } })
        }}
      />
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between', padding: 18 }}>
        <Card style={{ backgroundColor: 'rgba(15,20,27,0.82)' }}>
          <T medium>Scan a token</T>
          <T size={13} muted>{hint}</T>
        </Card>
        <View style={st.frame} />
        <Button kind="ghost" title="Cancel" onPress={() => router.back()} style={{ backgroundColor: 'rgba(15,20,27,0.82)' }} />
      </SafeAreaView>
    </View>
  )
}

const st = StyleSheet.create({
  frame: { alignSelf: 'center', width: 240, height: 240, borderRadius: 24, borderWidth: 2, borderColor: colors.accent },
})
