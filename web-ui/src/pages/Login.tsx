import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import { useAuth } from '../hooks/useAuth';
import { useI18n, LANG_OPTIONS } from '../i18n';
import { glass } from '../components/LiquidGlass';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // DEV BYPASS
  useState(() => {
    if (!import.meta.env.PROD) {
      localStorage.setItem('token', 'dev-bypass-token');
      localStorage.setItem('username', 'dev');
      navigate('/init', { replace: true });
    }
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/init');
    } catch (err: any) {
      console.error('[Login] 登录失败:', err.response?.data || err.message);
      setError(err.response?.data?.detail || t('login.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <Box
        sx={{
          width: 340,
          ...glass.thick,
          p: 4,
          textAlign: 'center',
        }}
      >
        {/* Logo */}
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(0,122,255,0.85), rgba(88,86,214,0.85))',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mx: 'auto',
            mb: 2,
            boxShadow: '0 4px 16px rgba(0,122,255,0.30), inset 0 1px 0 rgba(255,255,255,0.30)',
          }}
        >
          <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: 24 }}>O</Typography>
        </Box>

        <Typography sx={{ fontSize: 20, fontWeight: 600, mb: 0.5 }}>
          OpenCompany
        </Typography>
        <Typography sx={{ fontSize: 13, color: 'rgba(0,0,0,0.38)', mb: 3 }}>
          {t('login.subtitle')}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <TextField
            label={t('login.username')}
            fullWidth
            sx={{ mb: 1.5 }}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
          />
          <TextField
            label={t('login.password')}
            type="password"
            fullWidth
            sx={{ mb: 2.5 }}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={loading}
            sx={{ height: 38, fontSize: 14 }}
          >
            {loading ? <CircularProgress size={20} sx={{ color: '#fff' }} /> : t('login.submit')}
          </Button>
        </form>

        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.25)', mt: 2.5 }}>
          {t('login.hint')}
        </Typography>

        {/* Language switcher */}
        <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 0.5, mt: 2.5 }}>
          {LANG_OPTIONS.map((opt) => (
            <Box
              key={opt.code}
              onClick={() => setLang(opt.code)}
              sx={{
                fontSize: 11,
                px: 1,
                py: 0.25,
                borderRadius: '4px',
                cursor: 'pointer',
                color: lang === opt.code ? '#E8740C' : 'rgba(0,0,0,0.30)',
                fontWeight: lang === opt.code ? 600 : 400,
                '&:hover': { color: 'rgba(0,0,0,0.55)' },
                transition: 'color 0.15s ease',
              }}
            >
              {opt.label}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
