import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Avatar,
  Menu,
  MenuItem,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SettingsIcon from '@mui/icons-material/Settings';
import ExtensionIcon from '@mui/icons-material/Extension';
import PersonIcon from '@mui/icons-material/Person';
import ChatIcon from '@mui/icons-material/Chat';
import FolderIcon from '@mui/icons-material/Folder';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import LogoutIcon from '@mui/icons-material/Logout';
import LanguageIcon from '@mui/icons-material/Language';
import { glass } from './LiquidGlass';
import { useI18n, LANG_OPTIONS, type TKey } from '../i18n';

const SIDEBAR_WIDTH = 230;
const accent = '#E8740C';

const MENU_ITEMS: { textKey: TKey; path: string; icon: React.ReactNode }[] = [
  { textKey: 'nav.settings', path: '/init', icon: <SettingsIcon sx={{ fontSize: 17 }} /> },
  { textKey: 'nav.skills', path: '/skills', icon: <ExtensionIcon sx={{ fontSize: 17 }} /> },
  { textKey: 'nav.characters', path: '/characters', icon: <PersonIcon sx={{ fontSize: 17 }} /> },
  { textKey: 'nav.chat', path: '/chat', icon: <ChatIcon sx={{ fontSize: 17 }} /> },
  { textKey: 'nav.projects', path: '/projects', icon: <FolderIcon sx={{ fontSize: 17 }} /> },
  { textKey: 'nav.sop', path: '/sop', icon: <AccountTreeIcon sx={{ fontSize: 17 }} /> },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const username = localStorage.getItem('username') || '';
  const { t, lang, setLang } = useI18n();
  const [langAnchor, setLangAnchor] = useState<null | HTMLElement>(null);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    navigate('/login');
  };

  const currentLang = LANG_OPTIONS.find((l) => l.code === lang);

  const sidebarContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        ...glass.sidebar,
      }}
    >
      {/* App logo */}
      <Box sx={{ height: 54, display: 'flex', alignItems: 'center', px: 1.5, gap: 1.5 }}>
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: '9px',
            background: accent,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(232,116,12,0.3), inset 0 1px 0 rgba(255,255,255,0.3)',
          }}
        >
          <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>O</Typography>
        </Box>
        <Typography sx={{ fontWeight: 600, fontSize: 14, color: 'rgba(0,0,0,0.78)' }}>
          OpenCompany
        </Typography>
      </Box>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 0.5 }}>
        <Typography
          sx={{
            px: 1.5,
            pt: 1.5,
            pb: 0.5,
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(0,0,0,0.32)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          {t('nav.section')}
        </Typography>
        <List disablePadding>
          {MENU_ITEMS.map((item) => (
            <ListItemButton
              key={item.path}
              selected={location.pathname === item.path}
              onClick={() => {
                navigate(item.path);
                setMobileOpen(false);
              }}
              sx={{ minHeight: 32, py: 0.5 }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText
                primary={t(item.textKey)}
                slotProps={{
                  primary: {
                    sx: { fontSize: 13, fontWeight: location.pathname === item.path ? 500 : 400 },
                  },
                }}
              />
            </ListItemButton>
          ))}
        </List>
      </Box>

      {/* Bottom: Language + User */}
      <Box
        sx={{
          borderTop: '1px solid rgba(255,255,255,0.35)',
          p: 1.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        {/* Language switcher */}
        <Box
          onClick={(e) => setLangAnchor(e.currentTarget)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 0.5,
            py: 0.5,
            borderRadius: '6px',
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.3)' },
            transition: 'background 0.15s ease',
          }}
        >
          <LanguageIcon sx={{ fontSize: 16, color: 'rgba(0,0,0,0.35)' }} />
          <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.50)', fontWeight: 500 }}>
            {currentLang?.flag} {currentLang?.label}
          </Typography>
        </Box>

        {/* User */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar
            sx={{
              width: 26,
              height: 26,
              fontSize: 11,
              bgcolor: accent,
              boxShadow: '0 1px 4px rgba(232,116,12,0.25)',
            }}
          >
            {username.charAt(0).toUpperCase()}
          </Avatar>
          <Typography sx={{ flex: 1, fontSize: 12, fontWeight: 500, color: 'rgba(0,0,0,0.60)' }} noWrap>
            {username}
          </Typography>
          <IconButton
            size="small"
            onClick={handleLogout}
            sx={{ width: 26, height: 26, color: 'rgba(0,0,0,0.35)' }}
            title={t('nav.logout')}
          >
            <LogoutIcon sx={{ fontSize: 15 }} />
          </IconButton>
        </Box>
      </Box>

      {/* Language menu */}
      <Menu
        anchorEl={langAnchor}
        open={Boolean(langAnchor)}
        onClose={() => setLangAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              ...glass.panel,
              minWidth: 140,
              mt: -1,
            },
          },
        }}
      >
        {LANG_OPTIONS.map((opt) => (
          <MenuItem
            key={opt.code}
            selected={lang === opt.code}
            onClick={() => {
              setLang(opt.code);
              setLangAnchor(null);
            }}
            sx={{
              fontSize: 13,
              py: 0.75,
              borderRadius: '6px',
              mx: 0.5,
              '&.Mui-selected': { bgcolor: 'rgba(232,116,12,0.12)', color: accent },
            }}
          >
            {opt.flag}&nbsp;&nbsp;{opt.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', position: 'relative', zIndex: 1 }}>
      {/* Mobile toggle */}
      <IconButton
        onClick={() => setMobileOpen(!mobileOpen)}
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'fixed',
          top: 10,
          left: 10,
          zIndex: 1300,
          ...glass.thin,
          width: 36,
          height: 36,
        }}
      >
        <MenuIcon sx={{ fontSize: 18 }} />
      </IconButton>

      {/* Mobile drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, border: 'none', background: 'transparent' },
        }}
      >
        {sidebarContent}
      </Drawer>

      {/* Desktop sidebar */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
        }}
      >
        {sidebarContent}
      </Box>

      {/* Main content */}
      <Box
        component="main"
        sx={{
          flex: 1,
          overflow: 'auto',
          background: 'rgba(255,255,255,0.18)',
          borderLeft: '1px solid rgba(255,255,255,0.20)',
          position: 'relative',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
