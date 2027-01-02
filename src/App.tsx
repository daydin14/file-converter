import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { Route, Routes, useLocation } from 'react-router'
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
  )
}

function routedFiles(state: unknown): File[] {
  if (!state || typeof state !== 'object' || !('files' in state) || !Array.isArray(state.files)) return []
  return state.files.filter((file): file is File => file instanceof File)
}

function ImageRoute() {
  const location = useLocation()
  const files = useMemo(() => routedFiles(location.state), [location.state])
  const [contextFile, setContextFile] = useState<{ file: File; key: number } | null>(null)
  const [contextMessage, setContextMessage] = useState<string | null>(null)
  const openContextImage = useCallback((file: File) => {
    setContextMessage(null)
    setContextFile((current) => ({ file, key: (current?.key ?? 0) + 1 }))
  }, [])
  usePendingImage(openContextImage, setContextMessage, false)
  return (
    <>
      <Notice message={contextMessage} />
      <ImagePage
        key={contextFile ? `context-${contextFile.key}` : 'route'}
        initialFiles={contextFile ? [contextFile.file] : files}
      />
    </>
  )
}

function DataRoute() {
  const location = useLocation()
  const files = useMemo(() => routedFiles(location.state), [location.state])
  return <DataPage initialFiles={files} />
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
