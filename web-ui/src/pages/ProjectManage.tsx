import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import RefreshIcon from '@mui/icons-material/Refresh';
import HistoryIcon from '@mui/icons-material/History';
import client from '../api/client';
import { glass } from '../components/LiquidGlass';

// ============================================================
// 工具函数
// ============================================================

/** 从 axios 错误中提取可读的错误消息（兼容 422 数组格式和普通字符串） */
function extractError(e: any): string {
  const detail = e.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d: any) => d.msg || JSON.stringify(d)).join('; ');
  }
  return detail || e.message || '未知错误';
}

// ============================================================
// 类型定义（匹配后端数据模型）
// ============================================================

interface ProjectSummary {
  conversation_id: string;
  name: string;
  description: string;
  owner: string;
  status: string;
  milestones_count: number;
  tasks_count: number;
  created_at: string;
}

interface Milestone {
  id: string;
  title: string;
  description: string;
  due_at: string;
  status: string;
  created_at: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  assigned_to: string;
  status: string;
  due_at: string;
  created_at: string;
}

interface ProjectDetail {
  conversation_id: string;
  config: Record<string, any>;
  milestones: Milestone[];
  tasks: Task[];
  history: Task[];
}

// ============================================================
// 组件
// ============================================================

export default function ProjectManage() {
  // 项目列表
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // 项目详情
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // 弹窗
  const [createOpen, setCreateOpen] = useState(false);
  const [newProject, setNewProject] = useState({ name: '', description: '' });
  const [msOpen, setMsOpen] = useState(false);
  const [newMs, setNewMs] = useState({ title: '', description: '', due_at: '' });
  const [taskOpen, setTaskOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', description: '', assigned_to: '', due_at: '' });

  // 消息提示
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ---- 数据加载 ----

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await client.get('/web/projects');
      setProjects(res.data.projects || []);
    } catch (e: any) {
      setMessage({ type: 'error', text: '加载项目列表失败: ' + extractError(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (convId: string) => {
    setDetailLoading(true);
    try {
      const res = await client.get(`/web/projects/${convId}`);
      setDetail(res.data);
    } catch (e: any) {
      setMessage({ type: 'error', text: '加载项目详情失败: ' + extractError(e) });
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => { loadProjects(); }, [loadProjects]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
      setShowHistory(false);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  // ---- 项目 CRUD ----

  const handleCreateProject = async () => {
    try {
      await client.post('/web/projects', { name: newProject.name, description: newProject.description });
      setCreateOpen(false);
      setNewProject({ name: '', description: '' });
      setMessage({ type: 'success', text: '项目创建成功' });
      loadProjects();
    } catch (e: any) {
      setMessage({ type: 'error', text: '创建失败: ' + extractError(e) });
    }
  };

  const handleDeleteProject = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定删除此项目？所有数据将永久丢失。')) return;
    try {
      await client.delete(`/web/projects/${convId}`);
      if (selectedId === convId) setSelectedId(null);
      setMessage({ type: 'success', text: '项目已删除' });
      loadProjects();
    } catch (err: any) {
      setMessage({ type: 'error', text: '删除失败: ' + extractError(err) });
    }
  };

  // ---- 里程碑 CRUD ----

  const handleAddMilestone = async () => {
    if (!selectedId) return;
    try {
      await client.post(`/web/projects/${selectedId}/milestones`, newMs);
      setMsOpen(false);
      setNewMs({ title: '', description: '', due_at: '' });
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '添加里程碑失败: ' + extractError(e) });
    }
  };

  const handleDeleteMilestone = async (mid: string) => {
    if (!selectedId) return;
    try {
      await client.delete(`/web/projects/${selectedId}/milestones/${mid}`);
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '删除里程碑失败: ' + extractError(e) });
    }
  };

  const handleToggleMilestoneStatus = async (ms: Milestone) => {
    if (!selectedId) return;
    const nextStatus = ms.status === 'completed' ? 'pending' : 'completed';
    try {
      await client.put(`/web/projects/${selectedId}/milestones/${ms.id}`, { status: nextStatus });
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '更新里程碑失败: ' + extractError(e) });
    }
  };

  // ---- 任务 CRUD ----

  const handleAddTask = async () => {
    if (!selectedId) return;
    try {
      await client.post(`/web/projects/${selectedId}/tasks`, newTask);
      setTaskOpen(false);
      setNewTask({ title: '', description: '', assigned_to: '', due_at: '' });
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '创建任务失败: ' + extractError(e) });
    }
  };

  const handleCompleteTask = async (tid: string) => {
    if (!selectedId) return;
    try {
      await client.post(`/web/projects/${selectedId}/tasks/${tid}/complete`);
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '完成任务失败: ' + extractError(e) });
    }
  };

  const handleDeleteTask = async (tid: string) => {
    if (!selectedId) return;
    try {
      await client.delete(`/web/projects/${selectedId}/tasks/${tid}`);
      loadDetail(selectedId);
    } catch (e: any) {
      setMessage({ type: 'error', text: '删除任务失败: ' + extractError(e) });
    }
  };


  const getDetailProgress = () => {
    if (!detail) return 0;
    const total = detail.milestones.length + detail.tasks.length + detail.history.length;
    if (total === 0) return 0;
    const completed =
      detail.milestones.filter((m) => m.status === 'completed').length + detail.history.length;
    return Math.round((completed / total) * 100);
  };

  // ---- Shared sx helpers ----

  const sectionHeader = {
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.6px',
    color: 'rgba(0,0,0,0.38)',
  };

  const accentBlue = '#007AFF';
  const subtleText = 'rgba(0,0,0,0.45)';

  const dialogPaperProps = {
    sx: {
      ...glass.dialog,
    },
  };

  const glassTextField = {
    size: 'small' as const,
    fullWidth: true,
    margin: 'dense' as const,
    sx: {
      '& .MuiOutlinedInput-root': {
        borderRadius: '8px',
        fontSize: '13px',
        ...glass.input,
        '& fieldset': { borderColor: 'rgba(255,255,255,0.55)' },
        '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.75)' },
        '&.Mui-focused fieldset': { borderColor: accentBlue, borderWidth: '1.5px' },
      },
      '& .MuiInputLabel-root': { fontSize: '13px' },
    },
  };

  // ---- 渲染 ----

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" mt={8}>
        <CircularProgress size={28} sx={{ color: accentBlue }} />
      </Box>
    );
  }

  return (
    <Box maxWidth={1000} mx="auto" px={3} py={2}>
      {/* 消息提示 */}
      {message && (
        <Alert
          severity={message.type}
          sx={{
            mb: 2,
            borderRadius: '10px',
            border: '1px solid',
            borderColor: message.type === 'success' ? 'rgba(52,199,89,0.2)' : 'rgba(255,59,48,0.2)',
            backgroundColor: message.type === 'success' ? 'rgba(52,199,89,0.06)' : 'rgba(255,59,48,0.06)',
            fontSize: '13px',
          }}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      {!selectedId ? (
        /* ==================== 项目列表视图 ==================== */
        <>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
            <Typography sx={{ fontSize: '20px', fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>
              项目管理
            </Typography>
            <Box display="flex" gap={1} alignItems="center">
              <IconButton
                onClick={loadProjects}
                title="刷新"
                size="small"
                sx={{
                  color: subtleText,
                  '&:hover': { backgroundColor: 'rgba(255,255,255,0.30)' },
                }}
              >
                <RefreshIcon sx={{ fontSize: 18 }} />
              </IconButton>
              <Button
                startIcon={<AddIcon sx={{ fontSize: '16px !important' }} />}
                onClick={() => setCreateOpen(true)}
                variant="contained"
                size="small"
                sx={{
                  borderRadius: '8px',
                  textTransform: 'none',
                  fontWeight: 500,
                  fontSize: '13px',
                  px: 1.5,
                  backgroundColor: accentBlue,
                  boxShadow: 'none',
                  '&:hover': {
                    backgroundColor: 'rgba(0,122,255,0.85)',
                    boxShadow: 'none',
                  },
                }}
              >
                新建项目
              </Button>
            </Box>
          </Box>

          <Grid container spacing={2}>
            {projects.map((proj) => (
              <Grid size={{ xs: 12, md: 6 }} key={proj.conversation_id}>
                <Card
                  sx={{
                    ...glass.card,
                    cursor: 'pointer',
                    boxShadow: glass.card.boxShadow,
                    p: 0,
                  }}
                  onClick={() => setSelectedId(proj.conversation_id)}
                >
                  <CardContent sx={{ p: '24px !important' }}>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                      <Box flex={1} minWidth={0}>
                        <Typography
                          noWrap
                          sx={{ fontSize: '15px', fontWeight: 600, color: 'rgba(0,0,0,0.85)', mb: 0.5 }}
                        >
                          {proj.name}
                        </Typography>
                        <Typography
                          noWrap
                          sx={{ fontSize: '13px', color: subtleText, mb: 1.5 }}
                        >
                          {proj.description || '暂无描述'}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={(e) => handleDeleteProject(proj.conversation_id, e)}
                        sx={{
                          color: 'rgba(0,0,0,0.2)',
                          ml: 1,
                          '&:hover': { color: 'rgba(255,59,48,0.7)', backgroundColor: 'rgba(255,59,48,0.06)' },
                        }}
                      >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Box>

                    <Box display="flex" gap={0.75} mb={1.5} flexWrap="wrap">
                      <Chip
                        label={`${proj.milestones_count} 里程碑`}
                        size="small"
                        sx={{
                          ...glass.chip,
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 500,
                          height: '22px',
                          color: 'rgba(0,0,0,0.55)',
                          '.MuiChip-label': { px: 1 },
                        }}
                      />
                      <Chip
                        label={`${proj.tasks_count} 任务`}
                        size="small"
                        sx={{
                          ...glass.chip,
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 500,
                          height: '22px',
                          color: 'rgba(0,0,0,0.55)',
                          '.MuiChip-label': { px: 1 },
                        }}
                      />
                      {proj.owner && (
                        <Chip
                          label={proj.owner}
                          size="small"
                          sx={{
                            ...glass.chip,
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 500,
                            height: '22px',
                            backgroundColor: 'rgba(0,122,255,0.08)',
                            color: 'rgba(0,85,204,0.9)',
                            '.MuiChip-label': { px: 1 },
                          }}
                        />
                      )}
                    </Box>

                    {proj.created_at && (
                      <Typography sx={{ fontSize: '11px', color: 'rgba(0,0,0,0.32)' }}>
                        创建于 {new Date(
                          typeof proj.created_at === 'number' ? proj.created_at : proj.created_at
                        ).toLocaleDateString()}
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}

            {projects.length === 0 && (
              <Grid size={12}>
                <Box
                  p={6}
                  textAlign="center"
                  sx={{
                    ...glass.card,
                    '&:hover': { transform: 'none' },
                  }}
                >
                  <Typography sx={{ fontSize: '14px', color: subtleText }}>
                    暂无项目，点击「新建项目」开始
                  </Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </>
      ) : (
        /* ==================== 项目详情视图 ==================== */
        <Box>
          {/* 顶部导航栏 */}
          <Box display="flex" alignItems="center" gap={1.5} mb={2}>
            <IconButton
              onClick={() => setSelectedId(null)}
              size="small"
              sx={{
                color: accentBlue,
                '&:hover': { backgroundColor: 'rgba(0,122,255,0.06)' },
              }}
            >
              <ArrowBackIcon sx={{ fontSize: 20 }} />
            </IconButton>
            <Typography sx={{ fontSize: '20px', fontWeight: 600, color: 'rgba(0,0,0,0.85)', flex: 1 }}>
              {detail?.config?.name || selectedId}
            </Typography>
            <Chip
              label={`${getDetailProgress()}%`}
              size="small"
              sx={{
                ...glass.chip,
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 500,
                height: '22px',
                backgroundColor: getDetailProgress() === 100 ? 'rgba(52,199,89,0.1)' : 'rgba(0,122,255,0.08)',
                color: getDetailProgress() === 100 ? 'rgba(36,138,61,0.9)' : 'rgba(0,85,204,0.9)',
                '.MuiChip-label': { px: 1 },
              }}
            />
            <IconButton
              onClick={() => loadDetail(selectedId)}
              title="刷新"
              size="small"
              sx={{ color: subtleText, '&:hover': { backgroundColor: 'rgba(255,255,255,0.30)' } }}
            >
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>

          {detail?.config?.description && (
            <Typography sx={{ fontSize: '13px', color: subtleText, mb: 2, ml: 5 }}>
              {detail.config.description}
            </Typography>
          )}

          {detailLoading ? (
            <Box display="flex" justifyContent="center" mt={6}>
              <CircularProgress size={28} sx={{ color: accentBlue }} />
            </Box>
          ) : detail ? (
            <>
              {/* 进度条 */}
              <Box sx={{ mb: 3, ml: 5, mr: 1 }}>
                <LinearProgress
                  variant="determinate"
                  value={getDetailProgress()}
                  sx={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: 'rgba(255,255,255,0.30)',
                    '& .MuiLinearProgress-bar': {
                      borderRadius: 3,
                      backgroundColor: accentBlue,
                    },
                  }}
                />
              </Box>

              {/* ---- 里程碑 ---- */}
              <Box
                sx={{
                  mb: 3,
                  ...glass.panel,
                  p: 3,
                }}
              >
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography sx={sectionHeader}>里程碑</Typography>
                  <Button
                    startIcon={<AddIcon sx={{ fontSize: '14px !important' }} />}
                    onClick={() => setMsOpen(true)}
                    variant="text"
                    size="small"
                    sx={{
                      borderRadius: '8px',
                      textTransform: 'none',
                      fontWeight: 500,
                      fontSize: '13px',
                      px: 1.5,
                      color: accentBlue,
                    }}
                  >
                    添加里程碑
                  </Button>
                </Box>

                {detail.milestones.length === 0 ? (
                  <Typography sx={{ fontSize: '13px', color: subtleText, py: 1 }}>
                    暂无里程碑
                  </Typography>
                ) : (
                  detail.milestones.map((ms, idx) => (
                    <Box key={ms.id}>
                      <Box
                        display="flex"
                        alignItems="center"
                        gap={1.5}
                        sx={{
                          py: 1.5,
                          px: 1,
                          borderRadius: '8px',
                          backgroundColor: 'rgba(255,255,255,0.22)',
                          border: '1px solid rgba(255,255,255,0.35)',
                          mb: idx < detail.milestones.length - 1 ? 1 : 0,
                          '&:hover': { backgroundColor: 'rgba(255,255,255,0.35)' },
                          transition: 'background-color 0.15s ease',
                        }}
                      >
                        <Tooltip title={ms.status === 'completed' ? '标记未完成' : '标记完成'}>
                          <IconButton
                            size="small"
                            onClick={() => handleToggleMilestoneStatus(ms)}
                            sx={{
                              p: 0.5,
                              color: ms.status === 'completed' ? '#34C759' : 'rgba(0,0,0,0.2)',
                              '&:hover': {
                                color: ms.status === 'completed' ? 'rgba(36,138,61,0.9)' : 'rgba(0,0,0,0.4)',
                                backgroundColor: 'transparent',
                              },
                            }}
                          >
                            {ms.status === 'completed'
                              ? <CheckCircleIcon sx={{ fontSize: 20 }} />
                              : <RadioButtonUncheckedIcon sx={{ fontSize: 20 }} />
                            }
                          </IconButton>
                        </Tooltip>
                        <Box flex={1} minWidth={0}>
                          <Typography
                            sx={{
                              fontSize: '14px',
                              fontWeight: 500,
                              textDecoration: ms.status === 'completed' ? 'line-through' : 'none',
                              color: ms.status === 'completed' ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.8)',
                            }}
                          >
                            {ms.title}
                          </Typography>
                          {ms.description && (
                            <Typography sx={{ fontSize: '12px', color: subtleText, mt: 0.25 }}>
                              {ms.description}
                            </Typography>
                          )}
                        </Box>
                        {ms.due_at && (
                          <Chip
                            label={`截止 ${ms.due_at.split('T')[0]}`}
                            size="small"
                            sx={{
                              ...glass.chip,
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 500,
                              height: '22px',
                              backgroundColor: ms.status === 'completed'
                                ? 'rgba(52,199,89,0.1)'
                                : new Date(ms.due_at) < new Date()
                                ? 'rgba(255,59,48,0.1)'
                                : undefined,
                              color: ms.status === 'completed'
                                ? 'rgba(36,138,61,0.9)'
                                : new Date(ms.due_at) < new Date()
                                ? 'rgba(215,0,21,0.9)'
                                : 'rgba(0,0,0,0.55)',
                              '.MuiChip-label': { px: 1 },
                            }}
                          />
                        )}
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteMilestone(ms.id)}
                          sx={{
                            color: 'rgba(0,0,0,0.15)',
                            '&:hover': { color: 'rgba(255,59,48,0.6)', backgroundColor: 'transparent' },
                          }}
                        >
                          <DeleteIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Box>
                    </Box>
                  ))
                )}
              </Box>

              <Divider sx={{ borderColor: 'rgba(255,255,255,0.40)', my: 2 }} />

              {/* ---- 任务 ---- */}
              <Box
                sx={{
                  mb: 3,
                  ...glass.panel,
                  p: 3,
                }}
              >
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography sx={sectionHeader}>任务</Typography>
                  <Box display="flex" gap={1}>
                    <Button
                      startIcon={<HistoryIcon sx={{ fontSize: '14px !important' }} />}
                      onClick={() => setShowHistory(!showHistory)}
                      variant={showHistory ? 'contained' : 'outlined'}
                      size="small"
                      sx={{
                        borderRadius: '8px',
                        textTransform: 'none',
                        fontWeight: 500,
                        fontSize: '13px',
                        px: 1.5,
                        ...(showHistory
                          ? {
                              backgroundColor: accentBlue,
                              boxShadow: 'none',
                              '&:hover': { backgroundColor: 'rgba(0,122,255,0.85)', boxShadow: 'none' },
                            }
                          : {
                              borderColor: 'rgba(255,255,255,0.55)',
                              color: 'rgba(0,0,0,0.72)',
                              '&:hover': {
                                borderColor: 'rgba(255,255,255,0.75)',
                                backgroundColor: 'rgba(255,255,255,0.18)',
                              },
                            }),
                      }}
                    >
                      历史 ({detail.history.length})
                    </Button>
                    <Button
                      startIcon={<AddIcon sx={{ fontSize: '14px !important' }} />}
                      onClick={() => setTaskOpen(true)}
                      variant="text"
                      size="small"
                      sx={{
                        borderRadius: '8px',
                        textTransform: 'none',
                        fontWeight: 500,
                        fontSize: '13px',
                        px: 1.5,
                        color: accentBlue,
                      }}
                    >
                      添加任务
                    </Button>
                  </Box>
                </Box>

                {/* 活跃任务 */}
                {detail.tasks.length === 0 ? (
                  <Typography sx={{ fontSize: '13px', color: subtleText, py: 1 }}>
                    暂无活跃任务
                  </Typography>
                ) : (
                  <List dense disablePadding>
                    {detail.tasks.map((task, idx) => (
                      <Box key={task.id}>
                        <ListItem
                          sx={{
                            pl: 1,
                            pr: 1,
                            py: 1.25,
                            borderRadius: '8px',
                            backgroundColor: 'rgba(255,255,255,0.22)',
                            border: '1px solid rgba(255,255,255,0.35)',
                            mb: idx < detail.tasks.length - 1 ? 1 : 0,
                            '&:hover': { backgroundColor: 'rgba(255,255,255,0.35)' },
                            transition: 'background-color 0.15s ease',
                          }}
                          secondaryAction={
                            <Box display="flex" gap={0.25}>
                              <Tooltip title="标记完成">
                                <IconButton
                                  size="small"
                                  onClick={() => handleCompleteTask(task.id)}
                                  sx={{
                                    color: 'rgba(52,199,89,0.5)',
                                    '&:hover': { color: '#34C759', backgroundColor: 'transparent' },
                                  }}
                                >
                                  <CheckCircleIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                              </Tooltip>
                              <IconButton
                                size="small"
                                onClick={() => handleDeleteTask(task.id)}
                                sx={{
                                  color: 'rgba(0,0,0,0.15)',
                                  '&:hover': { color: 'rgba(255,59,48,0.6)', backgroundColor: 'transparent' },
                                }}
                              >
                                <DeleteIcon sx={{ fontSize: 15 }} />
                              </IconButton>
                            </Box>
                          }
                        >
                          <ListItemIcon sx={{ minWidth: 32 }}>
                            <RadioButtonUncheckedIcon sx={{ fontSize: 18, color: 'rgba(0,0,0,0.18)' }} />
                          </ListItemIcon>
                          <ListItemText
                            primary={task.title}
                            secondary={
                              [
                                task.description,
                                task.assigned_to && `分配给: ${task.assigned_to}`,
                                task.due_at && `截止: ${task.due_at.split('T')[0]}`,
                              ].filter(Boolean).join(' | ')
                            }
                            primaryTypographyProps={{
                              sx: { fontSize: '14px', fontWeight: 500, color: 'rgba(0,0,0,0.8)' },
                            }}
                            secondaryTypographyProps={{
                              sx: { fontSize: '12px', color: subtleText, mt: 0.25 },
                            }}
                          />
                        </ListItem>
                      </Box>
                    ))}
                  </List>
                )}

                {/* 历史任务（折叠区） */}
                {showHistory && detail.history.length > 0 && (
                  <Box sx={{ mt: 2.5, pt: 2, borderTop: '1px solid rgba(255,255,255,0.40)' }}>
                    <Typography sx={{ ...sectionHeader, mb: 1.5 }}>
                      已完成任务
                    </Typography>
                    <List dense disablePadding>
                      {detail.history.map((task, idx) => (
                        <Box key={task.id}>
                          <ListItem sx={{ pl: 1, py: 0.75, opacity: 0.55 }}>
                            <ListItemIcon sx={{ minWidth: 32 }}>
                              <CheckCircleIcon sx={{ fontSize: 18, color: '#34C759' }} />
                            </ListItemIcon>
                            <ListItemText
                              primary={task.title}
                              secondary={task.description}
                              sx={{ textDecoration: 'line-through' }}
                              primaryTypographyProps={{
                                sx: { fontSize: '13px', color: 'rgba(0,0,0,0.5)' },
                              }}
                              secondaryTypographyProps={{
                                sx: { fontSize: '12px', color: 'rgba(0,0,0,0.3)' },
                              }}
                            />
                          </ListItem>
                          {idx < detail.history.length - 1 && (
                            <Divider sx={{ borderColor: 'rgba(255,255,255,0.30)', ml: 5 }} />
                          )}
                        </Box>
                      ))}
                    </List>
                  </Box>
                )}
              </Box>
            </>
          ) : null}
        </Box>
      )}

      {/* ==================== 弹窗 ==================== */}

      {/* 新建项目 */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={dialogPaperProps}
      >
        <DialogTitle sx={{ fontSize: '16px', fontWeight: 600, pb: 0.5, pt: 3, px: 3 }}>
          新建项目
        </DialogTitle>
        <DialogContent sx={{ px: 3, pt: '12px !important' }}>
          <TextField
            label="项目名称"
            value={newProject.name}
            onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
            autoFocus
            {...glassTextField}
          />
          <TextField
            label="描述"
            multiline
            rows={2}
            value={newProject.description}
            onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
            {...glassTextField}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            onClick={() => setCreateOpen(false)}
            variant="text"
            size="small"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 500, fontSize: '13px', px: 1.5 }}
          >
            取消
          </Button>
          <Button
            onClick={handleCreateProject}
            disabled={!newProject.name.trim()}
            variant="contained"
            size="small"
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '13px',
              px: 1.5,
              backgroundColor: accentBlue,
              boxShadow: 'none',
              '&:hover': { backgroundColor: 'rgba(0,122,255,0.85)', boxShadow: 'none' },
            }}
          >
            创建
          </Button>
        </DialogActions>
      </Dialog>

      {/* 添加里程碑 */}
      <Dialog
        open={msOpen}
        onClose={() => setMsOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={dialogPaperProps}
      >
        <DialogTitle sx={{ fontSize: '16px', fontWeight: 600, pb: 0.5, pt: 3, px: 3 }}>
          添加里程碑
        </DialogTitle>
        <DialogContent sx={{ px: 3, pt: '12px !important' }}>
          <TextField
            label="标题"
            value={newMs.title}
            onChange={(e) => setNewMs({ ...newMs, title: e.target.value })}
            autoFocus
            {...glassTextField}
          />
          <TextField
            label="描述"
            value={newMs.description}
            onChange={(e) => setNewMs({ ...newMs, description: e.target.value })}
            {...glassTextField}
          />
          <TextField
            label="截止日期"
            type="date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={newMs.due_at}
            onChange={(e) => setNewMs({ ...newMs, due_at: e.target.value })}
            {...glassTextField}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            onClick={() => setMsOpen(false)}
            variant="text"
            size="small"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 500, fontSize: '13px', px: 1.5 }}
          >
            取消
          </Button>
          <Button
            onClick={handleAddMilestone}
            disabled={!newMs.title.trim()}
            variant="contained"
            size="small"
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '13px',
              px: 1.5,
              backgroundColor: accentBlue,
              boxShadow: 'none',
              '&:hover': { backgroundColor: 'rgba(0,122,255,0.85)', boxShadow: 'none' },
            }}
          >
            添加
          </Button>
        </DialogActions>
      </Dialog>

      {/* 添加任务 */}
      <Dialog
        open={taskOpen}
        onClose={() => setTaskOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={dialogPaperProps}
      >
        <DialogTitle sx={{ fontSize: '16px', fontWeight: 600, pb: 0.5, pt: 3, px: 3 }}>
          添加任务
        </DialogTitle>
        <DialogContent sx={{ px: 3, pt: '12px !important' }}>
          <TextField
            label="任务标题"
            value={newTask.title}
            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
            autoFocus
            {...glassTextField}
          />
          <TextField
            label="描述"
            value={newTask.description}
            onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
            {...glassTextField}
          />
          <TextField
            label="分配给（角色 ID）"
            value={newTask.assigned_to}
            onChange={(e) => setNewTask({ ...newTask, assigned_to: e.target.value })}
            {...glassTextField}
          />
          <TextField
            label="截止日期"
            type="date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={newTask.due_at}
            onChange={(e) => setNewTask({ ...newTask, due_at: e.target.value })}
            {...glassTextField}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            onClick={() => setTaskOpen(false)}
            variant="text"
            size="small"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 500, fontSize: '13px', px: 1.5 }}
          >
            取消
          </Button>
          <Button
            onClick={handleAddTask}
            disabled={!newTask.title.trim()}
            variant="contained"
            size="small"
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '13px',
              px: 1.5,
              backgroundColor: accentBlue,
              boxShadow: 'none',
              '&:hover': { backgroundColor: 'rgba(0,122,255,0.85)', boxShadow: 'none' },
            }}
          >
            添加
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
