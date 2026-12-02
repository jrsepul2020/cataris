import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AppShell } from './components/AppShell'
import { AppUnlock } from './components/AppUnlock'
import { isAppUnlocked } from './lib/appUnlock'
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
import { ProTastingList } from './pages/pro/ProTastingList'
import { ProGraficos } from './pages/pro/ProGraficos'
import { ProFeedback } from './pages/pro/ProFeedback'
import { ProResultados } from './pages/pro/ProResultados'
import { ProJoin } from './pages/pro/ProJoin'
import { ProInformeAdmin } from './pages/pro/ProInformeAdmin'
import { ProInformeCatador } from './pages/pro/ProInformeCatador'

/** Zona de organización: PIN + datos. Los enlaces /cata/:token quedan fuera. */
function OrganizationApp() {
  const [unlocked, setUnlocked] = useState(() => isAppUnlocked())

  if (!unlocked) {
    return <AppUnlock onUnlocked={() => setUnlocked(true)} />
  }

  return (
    <AppProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="ficha" element={<FichaCata />} />
          <Route path="catas" element={<Catas />} />
          <Route path="muestras" element={<Muestras />} />
          <Route path="analisis" element={<Analisis />} />
          <Route path="registrar" element={<RegistrarMuestras />} />
          <Route path="configuracion" element={<Configuracion />} />
          <Route path="pro" element={<ProTastingList />} />
          <Route path="pro/nueva" element={<ProAdminCreate />} />
          <Route path="pro/gestion/:tastingId" element={<ProAdminDashboard />} />
          <Route path="pro/gestion/:tastingId/:section" element={<ProAdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AppProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="cata/:token" element={<ProCataPanel />} />
        <Route path="cata/:token/ficha/:sampleId" element={<ProFichaCata />} />
        <Route path="cata/:token/graficos" element={<ProGraficos />} />
        <Route path="cata/:token/encuesta" element={<ProFeedback />} />
        <Route path="cata/:token/informe" element={<ProInformeCatador />} />
        <Route path="resultados/:resultsToken" element={<ProResultados />} />
        <Route path="unirse/:joinToken" element={<ProJoin />} />
        <Route path="pro/admin/:adminToken/informe" element={<ProInformeAdmin />} />
        <Route path="pro/gestion/:tastingId/informe" element={<ProInformeAdmin />} />
        <Route path="pro/admin/:adminToken" element={<ProAdminDashboard />} />
        <Route path="pro/admin/:adminToken/:section" element={<ProAdminDashboard />} />
        <Route path="*" element={<OrganizationApp />} />
      </Routes>
    </BrowserRouter>
  )
}
