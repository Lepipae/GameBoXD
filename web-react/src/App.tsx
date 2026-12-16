import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { SearchPage } from './pages/SearchPage';
import { GameDetailPage } from './pages/GameDetailPage';
import { MyListPage } from './pages/MyListPage';
import { InsertGamePage } from './pages/InsertGamePage';
import CRTWarp from './components/CRTWarp';
import { routerBasename } from './utils/basePath';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/busqueda" element={<SearchPage />} />
      <Route path="/juego/:id" element={<GameDetailPage />} />
      <Route
        path="/miLista"
        element={
          <ProtectedRoute>
            <MyListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/insertar"
        element={
          <ProtectedRoute requireAdmin>
            <InsertGamePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <>
      <div className="app-background" aria-hidden="true">
        <CRTWarp
          color="#C43A00"
          backgroundColor="#07080A"
          mask="aperture"
          speed={0.3}
          waveAmplitude={0.3}
          waveFrequency={2.4}
          levels={3}
          columns={80}
          persistence={0.42}
          curvature={0.25}
          scanlineStrength={0.45}
          scanlineFrequency={200}
          maskStrength={0.18}
          bloom={0.9}
          bloomRadius={0.9}
          rgbShift={0.002}
          noise={0.06}
          flicker={0.08}
          interference={0.12}
          vignette={0.55}
          brightness={0.55}
          mouseReact
          mouseStrength={0.28}
          changeOnClick={false}
          dpr={1.5}
          fps={30}
        />
      </div>
      <BrowserRouter basename={routerBasename()}>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </>
  );
}
