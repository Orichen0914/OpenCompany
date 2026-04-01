import { Box, Typography } from '@mui/material';
import ConstructionIcon from '@mui/icons-material/Construction';
import { glass } from '../components/LiquidGlass';
import { useI18n } from '../i18n';

export default function SopManage() {
  const { t } = useI18n();
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        minHeight: '60vh',
      }}
    >
      <Box
        sx={{
          ...glass.panel,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          px: 5,
          py: 4,
        }}
      >
        <ConstructionIcon sx={{ fontSize: 64, mb: 1.5, color: 'rgba(0,0,0,0.15)' }} />
        <Typography
          sx={{
            fontSize: 18,
            fontWeight: 600,
            color: 'text.primary',
            mb: 0.5,
          }}
        >
          {t('sop.title')}
        </Typography>
        <Typography
          sx={{
            fontSize: 13,
            color: 'rgba(0,0,0,0.35)',
          }}
        >
          {t('sop.wip')}
        </Typography>
      </Box>
    </Box>
  );
}
