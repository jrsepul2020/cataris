import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AppShell } from './components/AppShell'
import { Dashboard } from './pages/Dashboard'
import { FichaCata } from './pages/FichaCata'
import { Catas } from './pages/Catas'
import { Muestras } from './pages/Muestras'
import { Analisis } from './pages/Analisis'
import { RegistrarMuestras } from './pages/RegistrarMuestras'
import { Configuracion } from './pages/Configuracion'
import { ProCataPanel } from './pages/pro/ProCataPanel'
import { ProFichaCata } from './pages/pro/ProFichaCata'
import { ProAdminCreate } from './pages/pro/ProAdminCreate'
import { ProAdminDashboard } from './pages/pro/ProAdminDashboard'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* CATARIS PRO — catador: sin menú de la app clásica */}
          <Route path="cata/:token" element={<ProCataPanel />} />
          <Route path="cata/:token/ficha/:sampleId" element={<ProFichaCata />} />
          <Route path="pro/admin/:adminToken" element={<ProAdminDashboard />} />

          <Route element={<AppShell />}>
            <Route index element={<Dashboard />} />
            <Route path="ficha" element={<FichaCata />} />
            <Route path="catas" element={<Catas />} />
            <Route path="muestras" element={<Muestras />} />
            <Route path="analisis" element={<Analisis />} />
            <Route path="registrar" element={<RegistrarMuestras />} />
            <Route path="configuracion" element={<Configuracion />} />
            <Route path="pro" element={<ProAdminCreate />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
