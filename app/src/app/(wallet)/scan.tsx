import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { decodeBill, encodeBill } from '@/features/bills/bill'
import { Action, Body, ErrorText, Field, message } from '@/features/bills/ui'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export default function Scan() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [camera, setCamera] = useState(false)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const handled = useRef(false)

  function open(value: string) {
    try {
      const bill = decodeBill(value)
      handled.current = true
      setCamera(false)
      router.replace({ pathname: '/bill', params: { d: encodeBill(bill).split('=')[1] } })
    } catch (error) {
      handled.current = true
      setCamera(false)
      setError(message(error))
    }
  }

  return (
    <ShellUiPage>
      <Body>Point your camera at the organizer’s Quits QR code.</Body>
      <Action
        title={camera ? 'Close camera' : 'Open camera'}
        onPress={() => {
          if (camera) {
            setCamera(false)
            return
          }
          setError('')
          handled.current = false
          void (async () => {
            const allowed = permission?.granted || (await requestPermission()).granted
            if (allowed) setCamera(true)
            else setError('Camera permission is off. You can paste the bill link below.')
          })()
        }}
      />
      {camera && (
        <View className="overflow-hidden rounded-2xl" style={{ height: 300 }}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (!handled.current) open(data)
            }}
          />
        </View>
      )}
      <Field
        accessibilityLabel="Bill link"
        value={link}
        onChangeText={setLink}
        placeholder="Paste bill link"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Action
        title="Paste from clipboard"
        secondary
        onPress={() => {
          void Clipboard.getStringAsync().then(setLink, () => setError('Could not read the clipboard.'))
        }}
      />
      <Action title="Open bill link" disabled={!link.trim()} onPress={() => open(link)} />
      <ErrorText message={error} />
    </ShellUiPage>
  )
}
