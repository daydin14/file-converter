import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { routeDroppedFiles } from './lib/routeFiles'
import { Layout } from './components/Layout'
import { Notice } from './components/Notice'
import { usePendingImage } from './extension/usePendingImage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

const ImagePage = lazy(() => import('./pages/ImagePage').then((module) => ({ default: module.ImagePage })))
const PdfPage = lazy(() => import('./pages/PdfPage').then((module) => ({ default: module.PdfPage })))
const DataPage = lazy(() => import('./pages/DataPage').then((module) => ({ default: module.DataPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))

export default function App() {
  return (
    <>
    <ExtensionPendingFiles />
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route
          path="images"
          element={
            <ToolFallback>
              <ImageRoute />
            </ToolFallback>
          }
        />
        <Route
          path="pdf"
          element={
            <ToolFallback>
              <PdfRoute />
            </ToolFallback>
          }
        />
        <Route
          path="data"
          element={
            <ToolFallback>
              <DataRoute />
            </ToolFallback>
          }
        />
        <Route
          path="settings"
          element={
            <ToolFallback>
              <SettingsPage />
            </ToolFallback>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </>
  )
}

function routedFiles(state: unknown): File[] {
  if (!state || typeof state !== 'object' || !('files' in state) || !Array.isArray(state.files)) return []
  return state.files.filter((file): file is File => file instanceof File)
}

function ImageRoute() {
  const location = useLocation()
  const files = useMemo(() => routedFiles(location.state), [location.state])
  return <ImagePage key={location.key} initialFiles={files} />
}

// Extension full app: opens a file sent from a right-click menu in the matching tool.
function ExtensionPendingFiles() {
  const navigate = useNavigate()
  const [message, setMessage] = useState<string | null>(null)
  const openFile = useCallback(
    (file: File) => {
      const route = routeDroppedFiles([file])
      if (!route.ok) {
        setMessage(route.message)
        return
      }
      setMessage(null)
      void navigate(`/${route.tool}`, { state: { files: [file], pdfMode: route.pdfMode } })
    },
    [navigate],
  )
  usePendingImage(openFile, setMessage, false)
  if (!message) return null
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl">
      <Notice message={message} />
      <button type="button" className="btn btn-sm btn-ghost mt-1" onClick={() => setMessage(null)}>
        Dismiss
      </button>
    </div>
  )
}

function DataRoute() {
  const location = useLocation()
  const files = useMemo(() => routedFiles(location.state), [location.state])
  return <DataPage key={location.key} initialFiles={files} />
}

function PdfRoute() {
  const location = useLocation()
  const files = useMemo(() => routedFiles(location.state), [location.state])
  return <PdfPage key={location.key} initialFiles={files} initialMode={files.length > 0 ? 'render' : undefined} />
}

function ToolFallback({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center gap-3 py-24" role="status">
          <span className="loading loading-spinner loading-lg text-primary" />
          <p>Loading tool…</p>
        </div>
      }
    >
      {children}
    </Suspense>
  )
}
