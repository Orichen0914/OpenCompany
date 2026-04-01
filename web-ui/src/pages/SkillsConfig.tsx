import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import client from '../api/client';
import FileManager from '../components/FileManager';
import { glass } from '../components/LiquidGlass';
import { useI18n } from '../i18n';

interface SkillListItem {
  name: string;
  display_name: string;
  type: string;
  enabled: boolean;
}

export default function SkillsConfig() {
  const { t } = useI18n();
  const [skills, setSkills] = useState<SkillListItem[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const fetchSkills = () => {
    setLoading(true);
    client.get('/web/skills').then((res) => setSkills(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchSkills(); }, []);

  const handleExpand = (name: string) => {
    setExpanded(expanded === name ? null : name);
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await client.post('/web/skills', {
        name: newName.trim(),
        display_name: '',
        description: '',
        type: '',
        enabled: true,
        keywords: [],
        examples: [],
        priority: 5,
      });
      setDialogOpen(false);
      setNewName('');
      fetchSkills();
      setMessage({ type: 'success', text: t('skills.createSuccess') });
    } catch (err: any) {
      console.error('[SkillsConfig] 创建 skill 失败:', err.response?.data || err.message);
      setMessage({ type: 'error', text: err.response?.data?.detail || t('skills.createError') });
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`${t('skills.deleteConfirm')} "${name}"?`)) return;
    try {
      await client.delete(`/web/skills/${name}`);
      fetchSkills();
      if (expanded === name) setExpanded(null);
      setMessage({ type: 'success', text: t('skills.deleteSuccess') });
    } catch (err: any) {
      console.error('[SkillsConfig] 删除 skill 失败:', err.response?.data || err.message);
      setMessage({ type: 'error', text: err.response?.data?.detail || t('skills.deleteError') });
    }
  };

  if (loading) {
    return <Box display="flex" justifyContent="center" mt={4}><CircularProgress size={24} sx={{ color: 'rgba(0,0,0,0.35)' }} /></Box>;
  }

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto', py: 4, px: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography sx={{ fontSize: 18, fontWeight: 600, color: 'rgba(0,0,0,0.85)', letterSpacing: '-0.01em' }}>
          {t('skills.title')}
        </Typography>
        <Button
          startIcon={<AddIcon sx={{ fontSize: '16px !important' }} />}
          onClick={() => setDialogOpen(true)}
          sx={{
            textTransform: 'none',
            fontSize: 13,
            fontWeight: 500,
            color: '#007AFF',
            bgcolor: 'transparent',
            borderRadius: '6px',
            px: 1.5,
            py: 0.5,
            minWidth: 0,
            '&:hover': {
              bgcolor: 'rgba(0, 122, 255, 0.08)',
            },
          }}
        >
          {t('skills.new')}
        </Button>
      </Box>

      {/* Alert */}
      {message && (
        <Alert
          severity={message.type}
          onClose={() => setMessage(null)}
          sx={{
            mb: 2,
            borderRadius: '8px',
            fontSize: 13,
            '& .MuiAlert-icon': { fontSize: 18 },
          }}
        >
          {message.text}
        </Alert>
      )}

      {/* Section header */}
      <Typography
        sx={{
          fontSize: 11,
          fontWeight: 600,
          color: 'rgba(0,0,0,0.38)',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          mb: 1,
          px: 0.5,
        }}
      >
        {t('skills.configured')}
      </Typography>

      {/* Skills list */}
      <Box
        sx={{
          ...glass.panel,
          overflow: 'hidden',
        }}
      >
        <List disablePadding>
          {skills.map((skill, index) => (
            <Box key={skill.name}>
              {index > 0 && (
                <Box sx={{ mx: 1.5, borderTop: '1px solid rgba(255,255,255,0.35)' }} />
              )}
              <ListItemButton
                onClick={() => handleExpand(skill.name)}
                sx={{
                  py: 1,
                  px: 1.5,
                  mx: 0.5,
                  my: 0.25,
                  borderRadius: '6px',
                  transition: 'background 0.15s ease',
                  '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.35)',
                  },
                  '&.Mui-selected, &.Mui-selected:hover': {
                    bgcolor: 'rgba(255,255,255,0.30)',
                  },
                }}
                selected={expanded === skill.name}
              >
                <ListItemText
                  primary={skill.name}
                  primaryTypographyProps={{
                    fontSize: 13,
                    fontWeight: 400,
                    color: 'rgba(0,0,0,0.85)',
                    letterSpacing: '-0.005em',
                  }}
                />
                <IconButton
                  size="small"
                  onClick={(e) => { e.stopPropagation(); handleDelete(skill.name); }}
                  sx={{
                    mr: 0.5,
                    color: 'rgba(0,0,0,0.35)',
                    opacity: 0,
                    transition: 'opacity 0.15s ease',
                    '.MuiListItemButton-root:hover &': { opacity: 1 },
                    '&:hover': { color: '#FF3B30', bgcolor: 'rgba(255, 59, 48, 0.08)' },
                    width: 28,
                    height: 28,
                  }}
                >
                  <DeleteIcon sx={{ fontSize: 15 }} />
                </IconButton>
                {expanded === skill.name
                  ? <ExpandLessIcon sx={{ fontSize: 18, color: 'rgba(0,0,0,0.35)' }} />
                  : <ExpandMoreIcon sx={{ fontSize: 18, color: 'rgba(0,0,0,0.35)' }} />
                }
              </ListItemButton>

              <Collapse in={expanded === skill.name}>
                <Box
                  sx={{
                    mx: 1.5,
                    pb: 2,
                    pt: 1.5,
                    borderTop: '1px solid rgba(255,255,255,0.35)',
                    bgcolor: 'rgba(255,255,255,0.18)',
                    border: '1px solid rgba(255,255,255,0.30)',
                    borderRadius: '0 0 8px 8px',
                    px: 1.5,
                    mb: 0.5,
                  }}
                >
                  <FileManager
                    baseUrl={`/web/skills/${skill.name}/files`}
                    archiveUrl={`/web/skills/${skill.name}/archive`}
                    uploadUrl={`/web/skills/${skill.name}/upload`}
                  />
                </Box>
              </Collapse>
            </Box>
          ))}
          {skills.length === 0 && (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography sx={{ fontSize: 13, color: 'rgba(0,0,0,0.35)' }}>
                {t('skills.empty')}
              </Typography>
            </Box>
          )}
        </List>
      </Box>

      {/* 新建对话框 */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            ...glass.dialog,
            overflow: 'hidden',
          },
        }}
      >
        <DialogTitle
          sx={{
            fontSize: 15,
            fontWeight: 600,
            color: 'rgba(0,0,0,0.85)',
            pb: 0.5,
            pt: 2.5,
            px: 3,
          }}
        >
          {t('skills.new')}
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          <TextField
            label={t('skills.nameLabel')}
            fullWidth
            margin="dense"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
            variant="outlined"
            sx={{
              mt: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                fontSize: 13,
                '& fieldset': {
                  borderColor: 'rgba(255,255,255,0.55)',
                },
                '&:hover fieldset': {
                  borderColor: 'rgba(255,255,255,0.70)',
                },
                '&.Mui-focused fieldset': {
                  borderColor: '#007AFF',
                  borderWidth: '2px',
                },
              },
              '& .MuiInputLabel-root': {
                fontSize: 13,
                color: 'rgba(0,0,0,0.38)',
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
          <Button
            onClick={() => setDialogOpen(false)}
            sx={{
              textTransform: 'none',
              fontSize: 13,
              fontWeight: 500,
              color: 'rgba(0,0,0,0.45)',
              borderRadius: '6px',
              px: 2,
              '&:hover': { bgcolor: 'rgba(255,255,255,0.30)' },
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!newName.trim()}
            sx={{
              textTransform: 'none',
              fontSize: 13,
              fontWeight: 500,
              color: '#FFFFFF',
              bgcolor: '#007AFF',
              borderRadius: '6px',
              px: 2,
              boxShadow: 'none',
              '&:hover': {
                bgcolor: '#0066DD',
                boxShadow: 'none',
              },
              '&.Mui-disabled': {
                bgcolor: 'rgba(0, 122, 255, 0.35)',
                color: '#FFFFFF',
              },
            }}
          >
            {t('common.create')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
