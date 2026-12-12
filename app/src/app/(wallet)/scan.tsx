import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import { decodeBill, encodeBill } from '@/features/bills/bill'
import { Action, Copy, ErrorText, Field, message, Screen } from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'

const { color, radius } = quits

export default function Scan() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [camera, setCamera] = useState(true)
  const [link, setLink] = useState('')
  const [error, setError] = useState<{ title: string; text: string }>()
  const handled = useRef(false)
  const live = camera && permission?.granted === true

  function open(value: string) {
    try {
      const bill = decodeBill(value)
      handled.current = true
      setCamera(false)
      router.replace({ pathname: '/bill', params: { d: encodeBill(bill).split('=')[1] } })
    } catch (error) {
      handled.current = true
      setCamera(false)
      setError({ title: "That's not a Quits bill", text: message(error) })
    }
  }

  function startCamera() {
    setError(undefined)
    handled.current = false
    void (async () => {
      const allowed = permission?.granted || (await requestPermission()).granted
      if (allowed) setCamera(true)
      else setError({ title: 'Camera is off', text: 'Camera permission is off. You can paste the bill link below.' })
    })()
  }

  return (
    <Screen
      tone="ink"
      title="Scan to pay"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      hero={
        <View style={styles.hero}>
          <View style={styles.viewport}>
            {live ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  if (!handled.current) open(data)
                }}
              />
            ) : (
              <View style={styles.idle}>
                <Copy type="small" tone="panelMuted" style={styles.center}>
                  {permission && !permission.granted && !permission.canAskAgain
                    ? 'Camera access is blocked for Quits.'
                    : 'Quits uses the camera only to read the bill QR.'}
                </Copy>
                {permission && !permission.granted && !permission.canAskAgain ? (
                  <Action
                    title="Open settings"
                    tone="inverse"
                    shadow={false}
                    compact
                    onPress={() => void Linking.openSettings()}
                  />
                ) : (
                  <Action
                    title={permission?.granted ? 'Scan again' : 'Allow camera'}
                    tone="accent"
                    compact
                    onPress={startCamera}
                  />
                )}
              </View>
            )}
            <View pointerEvents="none" style={[styles.corner, styles.tl]} />
            <View pointerEvents="none" style={[styles.corner, styles.tr]} />
            <View pointerEvents="none" style={[styles.corner, styles.bl]} />
            <View pointerEvents="none" style={[styles.corner, styles.br]} />
          </View>
          <Copy type="bold" tone="paper" style={styles.center}>
            Point at the organizer’s Quits QR
          </Copy>
          <Copy type="small" tone="panelMuted" style={styles.center}>
            It opens the bill. Nothing is paid until you confirm.
          </Copy>
        </View>
      }
    >
      <Copy type="bold">Got a link instead?</Copy>
      <View style={styles.pasteRow}>
        <View style={styles.flex}>
          <Field
            accessibilityLabel="Bill link"
            value={link}
            onChangeText={setLink}
            placeholder="quits://bill?d=…"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => link.trim() && open(link)}
          />
        </View>
        <Action
          title="Paste"
          compact
          shadow={false}
          onPress={() => {
            void Clipboard.getStringAsync().then(
              (value) => {
                setLink(value)
                if (value.trim()) open(value)
              },
              () => setError({ title: 'Clipboard unavailable', text: 'Could not read the clipboard.' }),
            )
          }}
        />
      </View>
      {!!link.trim() && <Action title="Open bill link" secondary compact onPress={() => open(link)} />}
      <ErrorText
        title={error?.title}
        message={error?.text}
        actionTitle={error ? 'Scan again' : undefined}
        onAction={() => {
          setLink('')
          startCamera()
        }}
      />
    </Screen>
  )
}

const corner = 52
const stroke = 6

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  hero: { gap: 8, paddingTop: 8 },
  viewport: {
    alignSelf: 'center',
    width: '86%',
    aspectRatio: 1,
    borderRadius: radius.qr,
    overflow: 'hidden',
    backgroundColor: color.inkSoft,
    marginBottom: 10,
  },
  idle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 },
  corner: { position: 'absolute', width: corner, height: corner, borderColor: color.tomato },
  tl: { top: 0, left: 0, borderTopWidth: stroke, borderLeftWidth: stroke, borderTopLeftRadius: radius.qr },
  tr: { top: 0, right: 0, borderTopWidth: stroke, borderRightWidth: stroke, borderTopRightRadius: radius.qr },
  bl: { bottom: 0, left: 0, borderBottomWidth: stroke, borderLeftWidth: stroke, borderBottomLeftRadius: radius.qr },
  br: { bottom: 0, right: 0, borderBottomWidth: stroke, borderRightWidth: stroke, borderBottomRightRadius: radius.qr },
  pasteRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
})
