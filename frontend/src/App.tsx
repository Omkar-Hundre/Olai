import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SignIn } from '@/pages/SignIn';
import { SignUp } from '@/pages/SignUp';
import { NewDashboard } from '@/pages/NewDashboard';
import { Settings } from '@/pages/Settings';
import { Playground } from '@/pages/Playground';
import { GoogleCloudOAuthCallback } from '@/pages/GoogleCloudOAuthCallback';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuthStore } from '@/store/authStore';
import { useDownloadRestore } from '@/hooks/useDownloadRestore';

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  
  // Restore active downloads on app startup
  useDownloadRestore();

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/signin"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <SignIn />}
        />
        <Route
          path="/signup"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <SignUp />}
        />

        {/* Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <NewDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/playground"
          element={
            <ProtectedRoute>
              <Playground />
            </ProtectedRoute>
          }
        />
        <Route
          path="/auth/google-cloud/callback"
          element={<GoogleCloudOAuthCallback />}
        />

        {/* Default Route */}
        <Route
          path="/"
          element={<Navigate to={isAuthenticated ? "/dashboard" : "/signin"} replace />}
        />

        {/* 404 Route */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

