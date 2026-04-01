import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  Switch,
  TextField,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import client from '../api/client';
import FileManager from '../components/FileManager';
import { glass } from '../components/LiquidGlass';

interface ScheduledMessage {
  cron: string;
  topic: string;
  prompt: string;
  conv_id: string;
}

interface CharacterListItem {
  id: string;
  name: string;
  personality: string;
}

interface CharacterDetail {
  character: {
    id: string;
    name: string;
    personality: string;
    background: string;
    speaking_style: string;
    rules: string[];
    agent: {
      heartbeat_enabled: boolean;
      idle_timeout: number;
      sleep_hours: number[];
      scheduled_messages: ScheduledMessage[];
      autonomous_search_topics: string[];
      emotion_decay_rate: number;
    };
  };
  skills: {
    enabled_skills: string[];
  };
}

const emptyDetail: CharacterDetail = {
  character: {
    id: '', name: '', personality: '', background: '',
    speaking_style: '', rules: [],
    agent: {
      heartbeat_enabled: false, idle_timeout: 300,
      sleep_hours: [0, 7], scheduled_messages: [],
      autonomous_search_topics: [], emotion_decay_rate: 0.05,
    },
  },
  skills: { enabled_skills: [] },
};

/* ── Apple HIG-aligned form tokens ── */
const sectionLabel = {
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  color: 'rgba(0,0,0,0.38)',
  mb: 2,
  mt: 0,
};

// Unified field style — 36px height, 8px radius, 13px font
const fieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    fontSize: '13px',
    minHeight: 36,
  },
  '& .MuiInputLabel-root': {
    fontSize: '13px',
  },
};

// Section card container
const sectionCard = {
  p: 2.5,
  borderRadius: '10px',
  bgcolor: 'rgba(255,255,255,0.22)',
  border: '1px solid rgba(255,255,255,0.45)',
};

// Consistent grid spacing (12px)
const FIELD_GAP = 1.5;

export default function Characters() {
  const [list, setList] = useState<CharacterListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CharacterDetail | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [expandedFiles, setExpandedFiles] = useState<string | null>(null);
  const { t } = useI18n();

  const fetchList = () => {
    setLoading(true);
    client.get('/web/characters').then((res) => setList(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchList(); }, []);

  const handleEdit = async (id: string) => {
    const res = await client.get(`/web/characters/${id}`);
    setEditing(res.data);
    setIsNew(false);
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditing(JSON.parse(JSON.stringify(emptyDetail)));
    setIsNew(true);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      if (isNew) {
        await client.post('/web/characters', editing);
      } else {
        await client.put(`/web/characters/${editing.character.id}`, editing);
      }
      setDialogOpen(false);
      fetchList();
      setMessage({ type: 'success', text: isNew ? t('char.createSuccess') : t('char.saveSuccess') });
    } catch (err: any) {
      console.error('[Characters] 保存角色失败:', err.response?.data || err.message);
      setMessage({ type: 'error', text: err.response?.data?.detail || t('char.error') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(`${t('char.deleteConfirm')} "${id}"？`)) return;
    try {
      await client.delete(`/web/characters/${id}`);
      fetchList();
      setMessage({ type: 'success', text: t('char.deleteSuccess') });
    } catch (err: any) {
      console.error('[Characters] 删除角色失败:', err.response?.data || err.message);
      setMessage({ type: 'error', text: err.response?.data?.detail || t('char.error') });
    }
  };

  const updateChar = (field: string, value: any) => {
    if (!editing) return;
    setEditing({
      ...editing,
      character: { ...editing.character, [field]: value },
    });
  };

  const updateAgent = (field: string, value: any) => {
    if (!editing) return;
    setEditing({
      ...editing,
      character: {
        ...editing.character,
        agent: { ...editing.character.agent, [field]: value },
      },
    });
  };

  const updateScheduledMsg = (index: number, field: keyof ScheduledMessage, value: string) => {
    if (!editing) return;
    const msgs = [...editing.character.agent.scheduled_messages];
    msgs[index] = { ...msgs[index], [field]: value };
    updateAgent('scheduled_messages', msgs);
  };

  const addScheduledMsg = () => {
    if (!editing) return;
    const msgs = [...editing.character.agent.scheduled_messages, { cron: '', topic: '', prompt: '', conv_id: '' }];
    updateAgent('scheduled_messages', msgs);
  };

  const removeScheduledMsg = (index: number) => {
    if (!editing) return;
    const msgs = editing.character.agent.scheduled_messages.filter((_, i) => i !== index);
    updateAgent('scheduled_messages', msgs);
  };

  if (loading) {
    return <Box display="flex" justifyContent="center" mt={4}><CircularProgress /></Box>;
  }

  return (
    <Box px={3} py={1}>
      {/* ── Header ── */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography sx={{ fontSize: '20px', fontWeight: 700, color: 'rgba(0,0,0,0.85)' }}>
          {t('char.title')}
        </Typography>
        <Button
          startIcon={<AddIcon />}
          variant="contained"
          disableElevation
          onClick={handleNew}
          sx={{
            borderRadius: '8px',
            textTransform: 'none',
            fontSize: '13px',
            fontWeight: 500,
            px: 2,
            py: 0.75,
          }}
        >
          {t('char.new')}
        </Button>
      </Box>

      {/* ── Alert banner ── */}
      {message && (
        <Alert
          severity={message.type}
          sx={{ mb: 2, borderRadius: '10px', border: '1px solid rgba(255,255,255,0.5)' }}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      {/* ── Character grid ── */}
      <Grid container spacing={2}>
        {list.map((char) => (
          <Grid size={{ xs: 12, md: 6 }} key={char.id}>
            <Card sx={{ ...glass.card, boxShadow: glass.card.boxShadow }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 }, background: 'transparent' }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography sx={{ fontSize: '15px', fontWeight: 600, color: 'rgba(0,0,0,0.85)', lineHeight: 1.4 }}>
                      {char.name}
                    </Typography>
                    <Typography sx={{ fontSize: '11px', color: 'rgba(0,0,0,0.36)', mt: 0.25 }}>
                      ID: {char.id}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.25, ml: 1, flexShrink: 0 }}>
                    <IconButton
                      size="small"
                      onClick={() => handleEdit(char.id)}
                      sx={{ color: 'rgba(0,0,0,0.35)', '&:hover': { color: 'rgba(0,0,0,0.7)' } }}
                    >
                      <EditIcon sx={{ fontSize: 17 }} />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleDelete(char.id)}
                      sx={{ color: 'rgba(0,0,0,0.35)', '&:hover': { color: '#ff3b30' } }}
                    >
                      <DeleteIcon sx={{ fontSize: 17 }} />
                    </IconButton>
                  </Box>
                </Box>

                {/* Personality preview: 2 lines max */}
                <Typography
                  sx={{
                    fontSize: '13px',
                    color: 'rgba(0,0,0,0.45)',
                    mt: 1.25,
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {char.personality}
                </Typography>
              </CardContent>

              <CardActions sx={{ px: 2.5, pt: 0, pb: 2, background: 'transparent' }}>
                <Button
                  size="small"
                  startIcon={<FolderOpenIcon sx={{ fontSize: '16px !important' }} />}
                  onClick={() => setExpandedFiles(expandedFiles === char.id ? null : char.id)}
                  sx={{
                    textTransform: 'none',
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'rgba(0,0,0,0.5)',
                    borderRadius: '6px',
                    px: 1,
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.3)' },
                  }}
                >
                  {expandedFiles === char.id ? t('char.hideFiles') : t('char.files')}
                </Button>
              </CardActions>

              <Collapse in={expandedFiles === char.id}>
                <Box sx={{
                  px: 2.5,
                  pb: 2.5,
                  mx: 1,
                  mb: 1,
                  bgcolor: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.45)',
                  borderRadius: '10px',
                }}>
                  <FileManager
                    baseUrl={`/web/characters/${char.id}/files`}
                    archiveUrl={`/web/characters/${char.id}/archive`}
                    uploadUrl={`/web/characters/${char.id}/upload`}
                  />
                </Box>
              </Collapse>
            </Card>
          </Grid>
        ))}

        {/* ── Empty state ── */}
        {list.length === 0 && (
          <Grid size={12}>
            <Box
              display="flex"
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              py={10}
            >
              <PersonOutlineIcon sx={{ fontSize: 48, color: 'rgba(0,0,0,0.15)', mb: 1.5 }} />
              <Typography sx={{ fontSize: '14px', color: 'rgba(0,0,0,0.3)', fontWeight: 500 }}>
                {t('char.empty')}
              </Typography>
            </Box>
          </Grid>
        )}
      </Grid>

      {/* ── Edit dialog ── */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...glass.dialog } }}
      >
        <DialogTitle
          sx={{
            fontSize: '17px',
            fontWeight: 600,
            color: 'rgba(0,0,0,0.85)',
            px: 3,
            pt: 3,
            pb: 1,
          }}
        >
          {isNew ? t('char.new') : `${t('char.edit')}: ${editing?.character.name}`}
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 2 }}>
          {editing && (
            <Box display="flex" gap={2.5}>
              {/* ── Left column: 角色设定 ── */}
              <Box flex={1} minWidth={0}>
                <Box sx={sectionCard}>
                  <Typography sx={sectionLabel}>{t('char.section.basic')}</Typography>
                  <Grid container spacing={FIELD_GAP}>
                    <Grid size={6}>
                      <TextField label="ID" fullWidth size="small"
                        value={editing.character.id}
                        onChange={(e) => updateChar('id', e.target.value)}
                        disabled={!isNew} sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={6}>
                      <TextField label={t('char.name')} fullWidth size="small"
                        value={editing.character.name}
                        onChange={(e) => updateChar('name', e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField label={t('char.personality')} fullWidth size="small" multiline rows={2}
                        value={editing.character.personality}
                        onChange={(e) => updateChar('personality', e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField label={t('char.background')} fullWidth size="small" multiline rows={2}
                        value={editing.character.background}
                        onChange={(e) => updateChar('background', e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField label={t('char.speakingStyle')} fullWidth size="small" multiline rows={2}
                        value={editing.character.speaking_style}
                        onChange={(e) => updateChar('speaking_style', e.target.value)}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField label={t('char.rules')} fullWidth size="small" multiline rows={2}
                        value={editing.character.rules.join('\n')}
                        onChange={(e) => updateChar('rules', e.target.value.split('\n').filter(Boolean))}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField label={t('char.skills')} fullWidth size="small"
                        value={editing.skills.enabled_skills.join(', ')}
                        onChange={(e) => setEditing({
                          ...editing,
                          skills: { enabled_skills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) },
                        })}
                        sx={fieldSx}
                      />
                    </Grid>
                  </Grid>
                </Box>
              </Box>

              {/* ── Right column: Agent 配置 + 定时消息 ── */}
              <Box flex={1} minWidth={0} display="flex" flexDirection="column" gap={2}>
                {/* Agent 配置 */}
                <Box sx={sectionCard}>
                  <Typography sx={sectionLabel}>{t('char.section.agent')}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', height: 44, mb: 2 }}>
                    <Switch
                      checked={editing.character.agent.heartbeat_enabled}
                      onChange={(e) => updateAgent('heartbeat_enabled', e.target.checked)}
                    />
                    <Typography sx={{ fontSize: '13px', ml: 1.5, color: 'rgba(0,0,0,0.82)' }}>{t('char.heartbeat')}</Typography>
                  </Box>
                  <Grid container spacing={FIELD_GAP}>
                    <Grid size={6}>
                      <TextField label={t('char.idleTimeout')} fullWidth size="small" type="number"
                        value={editing.character.agent.idle_timeout}
                        onChange={(e) => updateAgent('idle_timeout', Number(e.target.value))}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={6}>
                      <TextField label={t('char.emotionDecay')} fullWidth size="small" type="number"
                        inputProps={{ step: 0.01, min: 0, max: 1 }}
                        value={editing.character.agent.emotion_decay_rate}
                        onChange={(e) => updateAgent('emotion_decay_rate', Number(e.target.value))}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={6}>
                      <TextField label={t('char.sleepHours')} fullWidth size="small"
                        value={editing.character.agent.sleep_hours.join(', ')}
                        onChange={(e) => updateAgent('sleep_hours',
                          e.target.value.split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
                        )}
                        sx={fieldSx}
                      />
                    </Grid>
                    <Grid size={6}>
                      <TextField label={t('char.searchTopics')} fullWidth size="small"
                        value={editing.character.agent.autonomous_search_topics.join(', ')}
                        onChange={(e) => updateAgent('autonomous_search_topics',
                          e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                        )}
                        sx={fieldSx}
                      />
                    </Grid>
                  </Grid>
                </Box>

                {/* 定时消息 */}
                <Box sx={{ ...sectionCard, flex: 1 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography sx={{ ...sectionLabel, mb: 0 }}>{t('char.section.messages')}</Typography>
                      {editing.character.agent.scheduled_messages.length > 0 && (
                        <Chip
                          label={editing.character.agent.scheduled_messages.length}
                          size="small"
                          sx={{ height: 18, fontSize: '10px', fontWeight: 600, bgcolor: 'rgba(0,0,0,0.06)', color: 'rgba(0,0,0,0.45)' }}
                        />
                      )}
                    </Box>
                    <Button size="small" startIcon={<AddIcon />} onClick={addScheduledMsg}
                      sx={{ textTransform: 'none', fontSize: '12px', fontWeight: 500, borderRadius: '8px', minHeight: 30 }}
                    >
                      {t('common.add')}
                    </Button>
                  </Box>

                  {editing.character.agent.scheduled_messages.map((msg, i) => (
                    <Box key={i} sx={{ mb: 1.5, p: 2, bgcolor: 'rgba(255,255,255,0.3)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.5)' }}>
                      <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                        <Typography sx={{ fontSize: '11px', fontWeight: 600, color: 'rgba(0,0,0,0.3)' }}>#{i + 1}</Typography>
                        <IconButton size="small" onClick={() => removeScheduledMsg(i)}
                          sx={{ color: 'rgba(0,0,0,0.3)', '&:hover': { color: '#ff3b30' }, p: 0.5 }}
                        >
                          <DeleteIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Box>
                      <Grid container spacing={FIELD_GAP}>
                        <Grid size={4}>
                          <TextField label="Cron" fullWidth size="small" value={msg.cron}
                            onChange={(e) => updateScheduledMsg(i, 'cron', e.target.value)}
                            placeholder="0 9 * * *" sx={fieldSx}
                          />
                        </Grid>
                        <Grid size={4}>
                          <TextField label="话题" fullWidth size="small" value={msg.topic}
                            onChange={(e) => updateScheduledMsg(i, 'topic', e.target.value)}
                            sx={fieldSx}
                          />
                        </Grid>
                        <Grid size={4}>
                          <TextField label="对话ID" fullWidth size="small" value={msg.conv_id}
                            onChange={(e) => updateScheduledMsg(i, 'conv_id', e.target.value)}
                            sx={fieldSx}
                          />
                        </Grid>
                        <Grid size={12}>
                          <TextField label="Prompt" fullWidth size="small" multiline rows={2} value={msg.prompt}
                            onChange={(e) => updateScheduledMsg(i, 'prompt', e.target.value)}
                            sx={fieldSx}
                          />
                        </Grid>
                      </Grid>
                    </Box>
                  ))}

                  {editing.character.agent.scheduled_messages.length === 0 && (
                    <Box py={3} textAlign="center">
                      <Typography sx={{ fontSize: '13px', color: 'rgba(0,0,0,0.25)' }}>{t('char.noMessages')}</Typography>
                    </Box>
                  )}
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2.5, borderTop: '1px solid rgba(255,255,255,0.4)' }}>
          <Button
            onClick={() => setDialogOpen(false)}
            sx={{
              textTransform: 'none',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 500,
              color: 'rgba(0,0,0,0.55)',
              px: 2.5,
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            variant="contained"
            disableElevation
            onClick={handleSave}
            disabled={saving}
            sx={{
              textTransform: 'none',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 500,
              px: 2.5,
            }}
          >
            {saving ? <CircularProgress size={18} /> : t('common.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
