import { useState, useCallback } from 'react';
import client from '../api/client';

export function useAuth() {
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('token')
  );
  const [username, setUsername] = useState<string | null>(
    () => localStorage.getItem('username')
  );

  const isLoggedIn = !!token;

  const login = useCallback(async (user: string, password: string) => {
    const res = await client.post('/web/login', { username: user, password });
    const { token: t, username: u } = res.data;
    localStorage.setItem('token', t);
    localStorage.setItem('username', u);
    setToken(t);
    setUsername(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken(null);
    setUsername(null);
  }, []);

  // 验证 token 有效性
  const verify = useCallback(async () => {
    if (!token) return false;
    try {
      await client.get('/web/me');
      return true;
    } catch (err: any) {
      console.error('[useAuth] token 验证失败:', err.response?.data || err.message);
      logout();
      return false;
    }
  }, [token, logout]);

  return { isLoggedIn, username, token, login, logout, verify };
}
