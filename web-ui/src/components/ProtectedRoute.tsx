import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import client from '../api/client';

export default function ProtectedRoute() {
  const location = useLocation();
  const token = localStorage.getItem('token');
  const [checking, setChecking] = useState(true);
  const [initialized, setInitialized] = useState<boolean | null>(null);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    // 检查系统初始化状态
    client.get('/web/system/init')
      .then((res) => {
        setInitialized(res.data.initialized);
      })
      .catch((err) => {
        console.error('[ProtectedRoute] 检查初始化状态失败:', err.response?.data || err.message);
        // DEV BYPASS: treat as initialized when backend is unreachable
        if (!import.meta.env.PROD) {
          console.warn('[ProtectedRoute] Backend unreachable — bypassing init check');
          setInitialized(true);
        } else {
          setInitialized(false);
        }
      })
      .finally(() => setChecking(false));
  }, [token, location.pathname]);

  // DEV: bypass auth when no backend
  if (!token && !import.meta.env.PROD) {
    localStorage.setItem('token', 'dev-bypass');
    window.location.reload();
    return null;
  }
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (checking) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  // 未初始化且不在初始化页 → 重定向
  if (!initialized && location.pathname !== '/init') {
    return <Navigate to="/init" replace />;
  }

  return <Outlet />;
}
