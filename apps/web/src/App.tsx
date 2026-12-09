import { WIDGET_SPOTIFY } from './config.ts'
import { Layout } from './layout/Layout.tsx'
import { SpotifyWidget } from './widgets/SpotifyWidget.tsx'

export function App() {
  return (
    <>
      <Layout />
      {WIDGET_SPOTIFY && <SpotifyWidget />}
    </>
  )
}
