import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { LiquidGlassBackdrop } from './components/LiquidGlass';
import { I18nProvider } from './i18n';
import Login from './pages/Login';
import SystemInit from './pages/SystemInit';
import SkillsConfig from './pages/SkillsConfig';
import Characters from './pages/Characters';
import GroupChat from './pages/GroupChat';
import ProjectManage from './pages/ProjectManage';
import SopManage from './pages/SopManage';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

const glassWhite = (a: number) => `rgba(255,255,255,${a})`;
const accent = '#E8740C';
const accentHover = '#D0680A';
const panelBg = glassWhite(0.50);
const panelBorder = glassWhite(0.60);
const inputBg = glassWhite(0.55);
const inputBorder = glassWhite(0.50);
const hoverBg = glassWhite(0.35);
const textPrimary = 'rgba(0,0,0,0.82)';
const textSecondary = 'rgba(0,0,0,0.48)';
const dividerColor = glassWhite(0.40);

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: accent },
    secondary: { main: '#5856D6' },
    error: { main: '#FF3B30' },
    warning: { main: '#FF9500' },
    success: { main: '#28CD41' },
    background: { default: 'transparent', paper: panelBg },
    text: { primary: textPrimary, secondary: textSecondary },
    divider: dividerColor,
  },
  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "Helvetica Neue", Arial, "Noto Sans SC", sans-serif',
    fontSize: 13,
    h4: { fontSize: '24px', fontWeight: 600, letterSpacing: '-0.01em' },
    h5: { fontSize: '18px', fontWeight: 600, letterSpacing: '-0.01em' },
    h6: { fontSize: '15px', fontWeight: 600 },
    subtitle1: { fontSize: '14px', fontWeight: 500 },
    subtitle2: { fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' as const, letterSpacing: '0.06em', color: textSecondary },
    body1: { fontSize: '13px', lineHeight: 1.5 },
    body2: { fontSize: '12px', lineHeight: 1.5 },
    caption: { fontSize: '11px', lineHeight: 1.4 },
    button: { fontSize: '13px', fontWeight: 500, textTransform: 'none' as const },
  },
  shape: { borderRadius: 12 },
  shadows: [
    'none',
    '0 1px 4px rgba(0,0,0,0.06)', '0 2px 8px rgba(0,0,0,0.06)',
    '0 2px 12px rgba(0,0,0,0.08)', '0 4px 16px rgba(0,0,0,0.08)',
    '0 4px 20px rgba(0,0,0,0.10)', '0 8px 28px rgba(0,0,0,0.12)',
    '0 8px 32px rgba(0,0,0,0.14)', '0 12px 40px rgba(0,0,0,0.16)',
    ...Array(16).fill('0 12px 40px rgba(0,0,0,0.16)'),
  ] as any,
  components: {
    MuiCssBaseline: { styleOverrides: { body: { backgroundColor: 'transparent' } } },
    MuiButton: {
      defaultProps: { disableElevation: true as const },
      styleOverrides: {
        root: { borderRadius: 10, fontWeight: 500, padding: '6px 16px', minHeight: 30, fontSize: '13px' },
        sizeSmall: { padding: '3px 10px', minHeight: 26, fontSize: '12px' },
        contained: {
          backgroundColor: accent,
          color: '#fff',
          boxShadow: '0 2px 8px rgba(232,116,12,0.25)',
          '&:hover': { backgroundColor: accentHover, boxShadow: '0 4px 12px rgba(232,116,12,0.35)' },
        },
        outlined: {
          borderColor: panelBorder,
          background: panelBg,
          '&:hover': { background: hoverBg, borderColor: panelBorder },
        },
        text: {
          color: accent,
          '&:hover': { background: hoverBg },
        },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', borderRadius: 12 } } },
    MuiSwitch: {
      styleOverrides: {
        root: { width: 40, height: 24, padding: 0 },
        switchBase: { padding: 2 },
        thumb: { width: 20, height: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.2)' },
        track: { borderRadius: 12, opacity: 1 },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 6 },
        bar: { borderRadius: 4 },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: '15px', fontWeight: 600, padding: '16px 20px 12px' } } },
    MuiDialogContent: { styleOverrides: { root: { padding: '12px 20px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '12px 20px 16px', gap: 8 } } },
    MuiCard: {
      styleOverrides: {
        root: {
          background: panelBg,
          backdropFilter: 'blur(30px) saturate(180%)',
          WebkitBackdropFilter: 'blur(30px) saturate(180%)',
          border: `1px solid ${panelBorder}`,
          borderRadius: 14,
          boxShadow: '0 2px 16px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.65)',
          transition: 'all 0.2s ease',
          '&:hover': {
            transform: 'translateY(-1px)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.75)',
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          background: 'rgba(255,255,255,0.72)',
          backdropFilter: 'blur(60px) saturate(200%)',
          WebkitBackdropFilter: 'blur(60px) saturate(200%)',
          border: `1px solid ${glassWhite(0.70)}`,
          borderRadius: 16,
          boxShadow: '0 24px 80px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.8)',
        },
        backdrop: { backgroundColor: 'rgba(0,0,0,0.15)', backdropFilter: 'blur(4px)' },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined' as const, size: 'small' as const },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8, fontSize: '13px',
            background: inputBg,
            backdropFilter: 'blur(10px)',
            '& fieldset': { borderColor: inputBorder },
            '&:hover fieldset': { borderColor: glassWhite(0.70) },
            '&.Mui-focused fieldset': {
              borderColor: accent, borderWidth: '2px',
              boxShadow: '0 0 0 3px rgba(232,116,12,0.15)',
            },
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8, fontWeight: 500, fontSize: '11px', height: 24,
          background: glassWhite(0.40),
          backdropFilter: 'blur(10px)',
          border: `1px solid ${glassWhite(0.50)}`,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 10, fontSize: '13px', backdropFilter: 'blur(20px)', border: `1px solid ${panelBorder}` },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8, margin: '1px 6px', padding: '5px 10px', transition: 'all 0.15s ease',
          '&:hover': { background: hoverBg },
          '&.Mui-selected': {
            background: 'rgba(232,116,12,0.12)',
            color: accent,
            '&:hover': { background: 'rgba(232,116,12,0.18)' },
            '& .MuiListItemIcon-root': { color: accent },
            '& .MuiListItemText-primary': { color: accent, fontWeight: 600 },
          },
        },
      },
    },
    MuiListItemIcon: {
      styleOverrides: { root: { minWidth: 32, color: textSecondary } },
    },
    MuiIconButton: {
      styleOverrides: { root: { borderRadius: 8, '&:hover': { backgroundColor: hoverBg } } },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 8, fontSize: '11px',
          background: 'rgba(30,30,30,0.72)',
          backdropFilter: 'blur(20px)',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { fontSize: '12px', borderColor: dividerColor, padding: '8px 12px' },
        head: {
          fontWeight: 600, fontSize: '11px', textTransform: 'uppercase' as const,
          letterSpacing: '0.04em', color: textSecondary,
          background: glassWhite(0.25),
        },
      },
    },
  },
});

export default function App() {
  return (
    <I18nProvider>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <LiquidGlassBackdrop />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/init" element={<SystemInit />} />
              <Route path="/skills" element={<SkillsConfig />} />
              <Route path="/characters" element={<Characters />} />
              <Route path="/chat" element={<GroupChat />} />
              <Route path="/projects" element={<ProjectManage />} />
              <Route path="/sop" element={<SopManage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/init" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
    </I18nProvider>
  );
}
