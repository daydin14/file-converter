import { SettingsView } from '../components/SettingsView'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function SettingsPage() {
  useDocumentTitle('Settings · File Converter')
  return <SettingsView />
}
