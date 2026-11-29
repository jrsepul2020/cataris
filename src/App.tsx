import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AppShell } from './components/AppShell'
import { Dashboard } from './pages/Dashboard'
import { FichaCata } from './pages/FichaCata'
import { RegistrarMuestras } from './pages/RegistrarMuestras'
import { Configuracion } from './pages/Configuracion'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Dashboard />} />
            <Route path="ficha" element={<FichaCata />} />
            <Route path="muestras" element={<RegistrarMuestras />} />
            <Route path="configuracion" element={<Configuracion />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
