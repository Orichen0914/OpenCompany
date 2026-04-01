import { useEffect, useState, useRef, useCallback } from 'react';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ClickAwayListener,
  IconButton,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Paper,
  TextField,
  Typography,
  Alert,
  FormControlLabel,
  Switch,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import AddIcon from '@mui/icons-material/Add';
import RefreshIcon from '@mui/icons-material/Refresh';
import PersonIcon from '@mui/icons-material/Person';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import FolderIcon from '@mui/icons-material/Folder';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import ImageIcon from '@mui/icons-material/Image';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import client from '../api/client';
import FileManager from '../components/FileManager';
import { glass } from '../components/LiquidGlass';

// ============================================================
// 类型定义
// ============================================================

interface Conversation {
  conversation_id: string;
  title: string;
  status: string;
  initiator_id: string;
  created_at: number;
  updated_at: number;
}

interface Attachment {
  type: string;       // "image" | "file"
  file_hash: string;
  mime_type: string;
  filename: string;
  size: number;
}

interface PendingFile {
  file: File;
  previewUrl?: string;
  uploading: boolean;
  uploaded?: Attachment;
  error?: string;
}

interface MessageContent {
  type: string;
  text: string;
  attachments?: Attachment[];
}

interface Message {
  id: string;
  sender_id: string;
  content: MessageContent;
  created_at: number;
}

interface HumanUser {
  username: string;
  type: 'human';
}

interface AICharacter {
  id: string;
  name: string;
  personality: string;
  type: 'ai';
}

interface Participant {
  id: string;
  name: string;
  type: 'human' | 'ai';
}

interface ConvMember {
  user_id: string;
  role: string;
  display_name: string;
  participant_type: string;
  joined_at: number;
}

interface CharacterDetail {
  id: string;
  name: string;
  personality: string;
  background: string;
  speaking_style: string;
  rules: string[];
  isAI: boolean;
}

// ============================================================
// 安全提取数组
// ============================================================

function toArray<T>(data: unknown): T[] {
  return Array.isArray(data) ? data : [];
}

// ============================================================
// 组件
// ============================================================

export default function GroupChat() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const userId = localStorage.getItem('username') || 'user';

  // 创建对话弹窗
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<Participant[]>([]);
  const [createProject, setCreateProject] = useState(true);
  const [humanUsers, setHumanUsers] = useState<HumanUser[]>([]);
  const [aiCharacters, setAICharacters] = useState<AICharacter[]>([]);

  // 文件上传
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 添加成员弹窗
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [addMemberPicks, setAddMemberPicks] = useState<Participant[]>([]);

  // 右侧信息面板
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [infoPanelView, setInfoPanelView] = useState<'info' | 'project' | 'knowledge'>('info');
  const [convMembers, setConvMembers] = useState<ConvMember[]>([]);
  const [convMeta, setConvMeta] = useState<any>(null);
  const [detailChar, setDetailChar] = useState<CharacterDetail | null>(null);
  const [showCharFiles, setShowCharFiles] = useState(false);

  // @ 提及
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [_mentionAnchor, setMentionAnchor] = useState<{ top: number; left: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ============================================================
  // 数据获取
  // ============================================================

  const fetchConversations = async () => {
    setLoading(true);
    try {
      const res = await client.get('/web/conversations', { params: { participant_id: userId } });
      setConversations(toArray(res.data.conversations));
    } catch (err: any) {
      console.error('[GroupChat] 获取对话列表失败:', err.response?.data || err.message);
      setError('无法连接到通讯层，请确保通讯层已启动');
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
    return () => {
      // 组件卸载时清理轮询
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  // WebSocket 实时消息推送（含自动重连）
  useEffect(() => {
    if (!selected) return;
    const token = localStorage.getItem('token');
    if (!token) return;

    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connectWs = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/chat/${selected}?token=${token}`;
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('[GroupChat] WebSocket 已连接:', selected);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          // 忽略 pong 等控制消息
          if (msg.type === 'pong') return;
          setMessages(prev => {
            if (prev.some(m => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // 收到推送说明 AI 已回复，停止轮询
          if (pollTimerRef.current) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        } catch (e) {
          console.warn('[GroupChat] WebSocket 消息解析失败:', e);
        }
      };

      ws.onclose = (e) => {
        console.log('[GroupChat] WebSocket 已断开:', e.code, e.reason);
        wsRef.current = null;
        // 非主动关闭时自动重连
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 3000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      wsRef.current = ws;
    };

    connectWs();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [selected]);

  const fetchMessages = async (convId: string) => {
    try {
      const res = await client.get(`/web/conversations/${convId}/messages`, {
        params: { limit: 50 },
      });
      const msgs: Message[] = toArray(res.data.messages);
      setMessages([...msgs].reverse());
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err: any) {
      console.error('[GroupChat] 获取消息失败:', err.response?.data || err.message);
      setMessages([]);
    }
  };

  const fetchConvInfo = useCallback(async (convId: string) => {
    try {
      const [metaRes, partRes] = await Promise.all([
        client.get(`/web/conversations/${convId}`),
        client.get(`/web/conversations/${convId}/context`, { params: { fields: 'participants' } }),
      ]);
      setConvMeta(metaRes.data);
      const ctx = partRes.data?.context || partRes.data;
      const members: ConvMember[] = toArray(ctx?.participants?.members);

      // 对 AI 成员，从对话级 card.json 读取最新名称覆盖 display_name
      const aiMembers = members.filter((m) => m.participant_type === 'ai');
      if (aiMembers.length > 0) {
        const cardResults = await Promise.allSettled(
          aiMembers.map((m) => client.get(`/web/conversations/${convId}/characters/${m.user_id}`)),
        );
        aiMembers.forEach((m, i) => {
          const result = cardResults[i];
          if (result.status === 'fulfilled') {
            const card = result.value.data;
            if (card?.name) {
              m.display_name = card.name;
            }
          }
        });
      }

      setConvMembers(members);
    } catch (err: any) {
      console.error('[GroupChat] 获取对话信息失败:', err.response?.data || err.message);
      setConvMembers([]);
    }
  }, []);

  const fetchAvailableParticipants = async () => {
    try {
      const [usersRes, charsRes] = await Promise.all([
        client.get('/web/users'),
        client.get('/web/characters'),
      ]);
      setHumanUsers(toArray<HumanUser>(usersRes.data));
      setAICharacters(
        toArray(charsRes.data).map((c: any) => ({ id: c.id, name: c.name, personality: typeof c.personality === 'string' ? c.personality : '', type: 'ai' as const }))
      );
    } catch (err: any) {
      console.error('[GroupChat] 获取参与者列表失败:', err.response?.data || err.message);
    }
  };

  // ============================================================
  // 事件处理
  // ============================================================

  const handleSelect = (convId: string) => {
    // 切换对话时清理上一次轮询
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setSelected(convId);
    setDetailChar(null);
    fetchMessages(convId);
    fetchConvInfo(convId);
  };

  // 从输入文本解析 @提及，匹配成员的 display_name 或 user_id
  const parseMentions = (text: string): string[] => {
    const mentionIds: string[] = [];
    // 匹配 @xxx 模式（非空白字符序列）
    const regex = /@(\S+)/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const name = match[1];
      const member = convMembers.find(
        (m) => m.display_name === name || m.user_id === name,
      );
      if (member && member.user_id !== userId) {
        mentionIds.push(member.user_id);
      }
    }
    return mentionIds;
  };

  // ============================================================
  // 文件上传逻辑
  // ============================================================

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !selected) return;
    const newPending: PendingFile[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const pf: PendingFile = {
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
        uploading: true,
      };
      newPending.push(pf);
    }
    setPendingFiles(prev => [...prev, ...newPending]);
    // 逐个上传
    for (const pf of newPending) {
      try {
        const formData = new FormData();
        formData.append('file', pf.file);
        const res = await client.post(`/web/conversations/${selected}/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const result = res.data;
        const att: Attachment = {
          type: pf.file.type.startsWith('image/') ? 'image' : 'file',
          file_hash: result.file_hash,
          mime_type: result.mime_type,
          filename: result.filename,
          size: result.size,
        };
        setPendingFiles(prev =>
          prev.map(p => p.file === pf.file ? { ...p, uploading: false, uploaded: att } : p)
        );
      } catch (err: any) {
        setPendingFiles(prev =>
          prev.map(p => p.file === pf.file ? { ...p, uploading: false, error: '上传失败' } : p)
        );
      }
    }
    // 清空 input 以便再次选择相同文件
    e.target.value = '';
  };

  const removePendingFile = (index: number) => {
    setPendingFiles(prev => {
      const pf = prev[index];
      if (pf?.previewUrl) URL.revokeObjectURL(pf.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  const handleSend = async () => {
    const hasText = input.trim().length > 0;
    const uploadedFiles = pendingFiles.filter(pf => pf.uploaded && !pf.error);
    if ((!hasText && uploadedFiles.length === 0) || !selected) return;
    const convId = selected;
    setSending(true);
    try {
      const mentions = parseMentions(input);
      const hasMentions = mentions.length > 0;
      const attachments = uploadedFiles.map(pf => pf.uploaded!);
      const contentType = attachments.length > 0 ? 'mixed' : 'text';
      await client.post(`/web/conversations/${convId}/chat`, {
        sender_id: userId,
        content: {
          type: contentType,
          text: input,
          ...(attachments.length > 0 ? { attachments } : {}),
        },
        metadata: hasMentions ? { mentions } : undefined,
      });
      setInput('');
      // 清理待发送文件
      pendingFiles.forEach(pf => { if (pf.previewUrl) URL.revokeObjectURL(pf.previewUrl); });
      setPendingFiles([]);
      await fetchMessages(convId);

      // 如果 @了AI，启动短时轮询兜底（WebSocket 可能未就绪）
      if (hasMentions) {
        // 清除上一次轮询
        if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        let pollCount = 0;
        pollTimerRef.current = setInterval(async () => {
          pollCount++;
          // 最多轮询 30 次（60秒），超时停止
          if (pollCount > 30 || convId !== selected) {
            if (pollTimerRef.current) {
              clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }
            return;
          }
          try {
            const res = await client.get(`/web/conversations/${convId}/messages`, {
              params: { limit: 50 },
            });
            const msgs: Message[] = toArray(res.data.messages);
            setMessages(prev => {
              const merged = [...prev];
              let added = false;
              for (const m of [...msgs].reverse()) {
                if (!merged.some(e => e.id === m.id)) {
                  merged.push(m);
                  added = true;
                }
              }
              if (added) {
                setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
              }
              return added ? merged : prev;
            });
          } catch {
            // 轮询失败静默忽略
          }
        }, 2000);
      }
    } catch (err: any) {
      console.error('[GroupChat] 发送消息失败:', err.response?.data || err.message);
      setError(err.response?.data?.error || err.response?.data?.detail || '发送失败');
    } finally {
      setSending(false);
    }
  };

  // ---- @ 提及输入处理 ----

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInput(val);

    // 检测光标前是否正在输入 @
    const cursorPos = e.target.selectionStart || val.length;
    const textBeforeCursor = val.slice(0, cursorPos);
    const atMatch = textBeforeCursor.match(/@(\S*)$/);

    if (atMatch) {
      setMentionFilter(atMatch[1].toLowerCase());
      setMentionOpen(true);
      // 弹出位置：基于输入框
      if (inputRef.current) {
        const rect = inputRef.current.getBoundingClientRect();
        setMentionAnchor({ top: rect.top, left: rect.left });
      }
    } else {
      setMentionOpen(false);
    }
  };

  // 候选成员列表（排除自己，按过滤词过滤）
  const mentionCandidates = convMembers.filter((m) => {
    if (m.user_id === userId) return false;
    const name = (m.display_name || m.user_id).toLowerCase();
    return name.includes(mentionFilter);
  });

  const handleMentionSelect = (member: ConvMember) => {
    const name = member.display_name || member.user_id;
    const cursorPos = inputRef.current?.selectionStart || input.length;
    const textBeforeCursor = input.slice(0, cursorPos);
    const textAfterCursor = input.slice(cursorPos);
    // 替换 @xxx 为 @完整名称
    const newBefore = textBeforeCursor.replace(/@\S*$/, `@${name} `);
    setInput(newBefore + textAfterCursor);
    setMentionOpen(false);
    inputRef.current?.focus();
  };

  // ---- 创建对话 ----

  const handleCreateOpen = () => {
    setNewTitle('');
    setNewGoal('');
    setSelectedParticipants([]);
    setCreateProject(true);
    fetchAvailableParticipants();
    setCreateOpen(true);
  };

  const handleCreateClose = () => setCreateOpen(false);

  const toggleParticipant = (_list: Participant[], setList: React.Dispatch<React.SetStateAction<Participant[]>>, p: Participant) => {
    setList((prev) => {
      const exists = prev.find((x) => x.id === p.id && x.type === p.type);
      if (exists) return prev.filter((x) => !(x.id === p.id && x.type === p.type));
      return [...prev, p];
    });
  };

  const isPicked = (list: Participant[], id: string, type: 'human' | 'ai') =>
    list.some((p) => p.id === id && p.type === type);

  const handleCreateSubmit = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const participants = selectedParticipants.map((p) => ({
        user_id: p.id,
        display_name: p.name,
        participant_type: p.type === 'ai' ? 'ai' : 'human',
      }));
      const hasAI = selectedParticipants.some((p) => p.type === 'ai');
      const res = await client.post('/web/conversations', {
        initiator_id: userId,
        channel: 'web',
        title: newTitle.trim(),
        goal: newGoal.trim() || undefined,
        participants,
        group_type: hasAI ? 'ai_character' : 'group_chat',
        create_project: createProject,
      });
      setCreateOpen(false);
      await fetchConversations();
      const newId = res.data.conversation_id;
      if (newId) handleSelect(newId);
    } catch (err: any) {
      console.error('[GroupChat] 创建对话失败:', err.response?.data || err.message);
      setError(err.response?.data?.error || err.response?.data?.detail || '创建对话失败');
    } finally {
      setCreating(false);
    }
  };

  // ---- 添加成员 ----

  const handleAddMemberOpen = () => {
    setAddMemberPicks([]);
    fetchAvailableParticipants();
    setAddMemberOpen(true);
  };

  const handleAddMemberClose = () => setAddMemberOpen(false);

  const handleAddMemberSubmit = async () => {
    if (!selected || addMemberPicks.length === 0) return;
    setAddingMember(true);
    try {
      // 1. 读取当前 participants.json
      const ctxRes = await client.get(`/web/conversations/${selected}/context`, { params: { fields: 'participants' } });
      const ctx = ctxRes.data?.context || ctxRes.data;
      const participants = ctx?.participants || { members: [], roles: {}, max_members: 50 };
      const members: any[] = toArray(participants.members);

      // 2. 逐个添加到 team_roster 和 participants
      for (const p of addMemberPicks) {
        // AI 角色卡是实例化的，同一角色可多次添加，需要生成唯一 participant_id
        let participantId = p.id;
        if (p.type === 'ai') {
          const existingCount = members.filter((m: any) => m.user_id === p.id || m.user_id.startsWith(`${p.id}_`)).length;
          if (existingCount > 0) {
            participantId = `${p.id}_${String(existingCount + 1).padStart(2, '0')}`;
          }
        }
        const memberData = {
          user_id: participantId,
          display_name: p.name,
          participant_type: p.type === 'ai' ? 'ai' : 'human',
          role: 'member',
          character_template_id: p.type === 'ai' ? p.id : undefined,
        };
        // 写入 team_roster（含角色目录初始化和路由条目）
        await client.post(`/web/conversations/${selected}/team/members`, memberData);
        // 追加到 participants
        if (!members.some((m: any) => m.user_id === participantId)) {
          members.push({ ...memberData, joined_at: Date.now() });
        }
      }

      // 3. 写回 participants.json
      await client.put(`/web/conversations/${selected}/context/participants`, {
        ...participants,
        members,
      });

      setAddMemberOpen(false);
      await fetchConvInfo(selected);
    } catch (err: any) {
      console.error('[GroupChat] 添加成员失败:', err.response?.data || err.message);
      setError(err.response?.data?.error || err.response?.data?.detail || '添加成员失败');
    } finally {
      setAddingMember(false);
    }
  };

  // ---- 查看/刷新角色详情 ----

  const fetchCharDetail = useCallback(async (charId: string) => {
    // 优先从对话级角色卡加载（对话内实际使用的配置）
    try {
      const res = await client.get(`/web/conversations/${selected}/characters/${charId}`);
      const c = res.data;
      if (c) {
        setDetailChar({
          id: charId,
          name: c.name || charId,
          personality: c.personality || '',
          background: c.background || '',
          speaking_style: c.speaking_style || '',
          rules: toArray(c.rules),
          isAI: true,
        });
        return;
      }
    } catch { /* fallthrough */ }
    // 回退到全局角色卡
    try {
      const res = await client.get(`/web/characters/${charId}`);
      const c = res.data?.character;
      if (c) {
        setDetailChar({
          id: c.id,
          name: c.name,
          personality: c.personality || '',
          background: c.background || '',
          speaking_style: c.speaking_style || '',
          rules: c.rules || [],
          isAI: true,
        });
        return;
      }
    } catch { /* fallthrough */ }
    setDetailChar({
      id: charId, name: charId, personality: '', background: '',
      speaking_style: '', rules: [], isAI: true,
    });
  }, [selected]);

  const handleViewMember = async (member: ConvMember) => {
    setInfoPanelView('info');
    setShowCharFiles(false);
    if (member.participant_type !== 'ai') {
      setDetailChar({
        id: member.user_id,
        name: member.display_name || member.user_id,
        personality: '', background: '', speaking_style: '', rules: [],
        isAI: false,
      });
      return;
    }
    await fetchCharDetail(member.user_id);
  };

  // ---- 删除对话 ----

  const handleDeleteConversation = async () => {
    if (!selected) return;
    const title = currentConv?.title || selected;
    if (!confirm(`确定永久删除对话「${title}」？此操作不可恢复！`)) return;
    try {
      await client.delete(`/web/conversations/${selected}`, { params: { permanent: true } });
      setSelected(null);
      setMessages([]);
      setConvMembers([]);
      setConvMeta(null);
      setShowInfoPanel(false);
      setDetailChar(null);
      await fetchConversations();
    } catch (err: any) {
      console.error('[GroupChat] 删除对话失败:', err.response?.data || err.message);
      setError(err.response?.data?.error || err.response?.data?.detail || '删除对话失败');
    }
  };

  // ---- 移除成员 ----

  const handleRemoveMember = async (member: ConvMember) => {
    if (!selected) return;
    if (!confirm(`确定将「${member.display_name || member.user_id}」移出对话？`)) return;
    try {
      await client.delete(`/web/conversations/${selected}/members/${member.user_id}`);
      await fetchConvInfo(selected);
    } catch (err: any) {
      console.error('[GroupChat] 移除成员失败:', err.response?.data || err.message);
      setError(err.response?.data?.error || err.response?.data?.detail || '移除成员失败');
    }
  };

  // ============================================================
  // 工具函数
  // ============================================================

  const isMe = (senderId: string) => senderId === userId;

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const currentConv = conversations.find((c) => c.conversation_id === selected);

  // 过滤掉已在群组中的成员
  const existingIds = new Set(convMembers.map((m) => m.user_id));
  const filteredHumans = humanUsers.filter((u) => !existingIds.has(u.username));
  // AI 角色卡是实例化的，同一角色可多次添加到群组，不需要过滤
  const filteredAIs = aiCharacters;

  // ============================================================
  // 参与者选择列表（复用于创建和添加成员弹窗）
  // ============================================================

  const renderParticipantPicker = (
    picks: Participant[],
    setPicks: React.Dispatch<React.SetStateAction<Participant[]>>,
    humans: HumanUser[],
    ais: AICharacter[],
  ) => (
    <>
      {/* 已选 */}
      {picks.length > 0 && (
        <Box>
          <Typography sx={{ mb: 0.5, display: 'block', fontSize: 11, color: 'rgba(255,255,255,0.55)', fontWeight: 500 }}>
            已选 ({picks.length})
          </Typography>
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
            {picks.map((p) => (
              <Chip
                key={`${p.type}-${p.id}`}
                icon={p.type === 'ai' ? <SmartToyIcon sx={{ fontSize: 14 }} /> : <PersonIcon sx={{ fontSize: 14 }} />}
                label={p.name}
                size="small"
                sx={{
                  borderRadius: '6px',
                  fontSize: 12,
                  height: 26,
                  bgcolor: p.type === 'ai' ? 'rgba(149,97,226,0.15)' : 'rgba(0,122,255,0.15)',
                  color: p.type === 'ai' ? 'rgba(180,140,255,0.95)' : 'rgba(100,180,255,0.95)',
                  border: '1px solid ' + (p.type === 'ai' ? 'rgba(149,97,226,0.25)' : 'rgba(0,122,255,0.25)'),
                  '& .MuiChip-icon': { color: 'inherit' },
                  '& .MuiChip-deleteIcon': { color: 'inherit', opacity: 0.6, '&:hover': { opacity: 1 } },
                }}
                onDelete={() => toggleParticipant(picks, setPicks, p)}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* 用户 */}
      <Box>
        <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5, fontSize: 12, fontWeight: 600, color: 'rgba(0,0,0,0.7)' }}>
          <PersonIcon sx={{ fontSize: 15, color: 'rgba(0,122,255,0.85)' }} />
          用户
        </Typography>
        <Box sx={{ maxHeight: 160, overflow: 'auto', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.20)', bgcolor: 'rgba(255,255,255,0.08)' }}>
          <List dense disablePadding>
            {humans.map((u) => (
              <ListItemButton
                key={u.username}
                onClick={() => toggleParticipant(picks, setPicks, { id: u.username, name: u.username, type: 'human' })}
                selected={isPicked(picks, u.username, 'human')}
                dense
                sx={{
                  borderRadius: '6px',
                  mx: 0.5,
                  my: 0.25,
                  '&.Mui-selected': { bgcolor: 'rgba(0,122,255,0.12)', '&:hover': { bgcolor: 'rgba(0,122,255,0.18)' } },
                }}
              >
                <Checkbox
                  size="small"
                  checked={isPicked(picks, u.username, 'human')}
                  sx={{ p: 0.5, mr: 1, color: 'rgba(0,0,0,0.2)', '&.Mui-checked': { color: 'rgba(0,122,255,0.85)' } }}
                />
                <ListItemText primary={u.username} primaryTypographyProps={{ fontSize: 13 }} />
              </ListItemButton>
            ))}
            {humans.length === 0 && (
              <Box p={1.5} textAlign="center">
                <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.35)' }}>暂无可添加的用户</Typography>
              </Box>
            )}
          </List>
        </Box>
      </Box>

      {/* 角色卡机器人 */}
      <Box>
        <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5, fontSize: 12, fontWeight: 600, color: 'rgba(0,0,0,0.7)' }}>
          <SmartToyIcon sx={{ fontSize: 15, color: 'rgba(149,97,226,0.85)' }} />
          角色卡机器人
        </Typography>
        <Box sx={{ maxHeight: 160, overflow: 'auto', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.20)', bgcolor: 'rgba(255,255,255,0.08)' }}>
          <List dense disablePadding>
            {ais.map((c) => (
              <ListItemButton
                key={c.id}
                onClick={() => toggleParticipant(picks, setPicks, { id: c.id, name: c.name, type: 'ai' })}
                selected={isPicked(picks, c.id, 'ai')}
                dense
                sx={{
                  borderRadius: '6px',
                  mx: 0.5,
                  my: 0.25,
                  '&.Mui-selected': { bgcolor: 'rgba(149,97,226,0.12)', '&:hover': { bgcolor: 'rgba(149,97,226,0.18)' } },
                }}
              >
                <Checkbox
                  size="small"
                  checked={isPicked(picks, c.id, 'ai')}
                  sx={{ p: 0.5, mr: 1, color: 'rgba(0,0,0,0.2)', '&.Mui-checked': { color: 'rgba(149,97,226,0.85)' } }}
                />
                <ListItemText
                  primary={c.name}
                  secondary={typeof c.personality === 'string' && c.personality ? c.personality.slice(0, 40) + (c.personality.length > 40 ? '...' : '') : c.id}
                  primaryTypographyProps={{ fontSize: 13 }}
                  secondaryTypographyProps={{ fontSize: 11, color: 'rgba(0,0,0,0.35)' }}
                />
              </ListItemButton>
            ))}
            {ais.length === 0 && (
              <Box p={1.5} textAlign="center">
                <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.35)' }}>暂无可添加的角色</Typography>
              </Box>
            )}
          </List>
        </Box>
      </Box>
    </>
  );

  // ============================================================
  // 渲染
  // ============================================================

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" sx={{ height: 'calc(100vh)' }}>
        <CircularProgress sx={{ color: 'rgba(0,122,255,0.85)' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ height: 'calc(100vh)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {error && (
        <Alert
          severity="error"
          sx={{
            mx: 2, mt: 1, flexShrink: 0, borderRadius: '8px',
            bgcolor: 'rgba(255,59,48,0.12)',
            border: '1px solid rgba(255,59,48,0.20)',
            backdropFilter: 'blur(20px)',
            '& .MuiAlert-icon': { color: 'rgba(255,59,48,0.90)' },
          }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      <Box sx={{ flexGrow: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ---- 左侧对话列表 ---- */}
        <Box sx={{
          width: 260,
          minWidth: 260,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          ...glass.sidebar,
        }}>
          {/* Top area with title + actions */}
          <Box sx={{
            px: 1.5, pt: 2, pb: 1,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexShrink: 0,
          }}>
            <Typography sx={{ pl: 0.5, fontSize: 13, fontWeight: 700, color: 'rgba(0,0,0,0.85)', letterSpacing: '-0.01em' }}>
              对话列表
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.25 }}>
              <IconButton
                size="small"
                onClick={fetchConversations}
                sx={{ width: 28, height: 28, color: 'rgba(0,0,0,0.4)', '&:hover': { color: 'rgba(0,122,255,0.85)', bgcolor: 'rgba(0,122,255,0.08)' } }}
              >
                <RefreshIcon sx={{ fontSize: 17 }} />
              </IconButton>
              <IconButton
                size="small"
                onClick={handleCreateOpen}
                sx={{ width: 28, height: 28, color: 'rgba(0,0,0,0.4)', '&:hover': { color: 'rgba(0,122,255,0.85)', bgcolor: 'rgba(0,122,255,0.08)' } }}
              >
                <AddIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Box>
          </Box>

          {/* Conversation list */}
          <List dense disablePadding sx={{ flexGrow: 1, overflow: 'auto', px: 1, pb: 1 }}>
            {conversations.map((conv) => (
              <ListItemButton
                key={conv.conversation_id}
                selected={selected === conv.conversation_id}
                onClick={() => handleSelect(conv.conversation_id)}
                sx={{
                  borderRadius: '8px',
                  mb: 0.25,
                  py: 0.75,
                  px: 1,
                  minHeight: 0,
                  transition: 'all 0.15s ease',
                  '&.Mui-selected': {
                    ...glass.selected,
                    borderRadius: '8px',
                    '&:hover': { background: 'rgba(0,122,255,0.80)' },
                    '& .MuiListItemText-primary': { color: 'rgba(255,255,255,0.95)' },
                    '& .MuiListItemText-secondary': { color: 'rgba(255,255,255,0.65)' },
                  },
                  '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.35)',
                  },
                }}
              >
                <ListItemText
                  primary={conv.title || conv.conversation_id}
                  secondary={conv.status}
                  primaryTypographyProps={{
                    fontSize: 13,
                    fontWeight: 500,
                    noWrap: true,
                    color: 'rgba(0,0,0,0.85)',
                    lineHeight: 1.3,
                  }}
                  secondaryTypographyProps={{
                    fontSize: 11,
                    color: 'rgba(0,0,0,0.4)',
                    noWrap: true,
                    lineHeight: 1.3,
                  }}
                />
              </ListItemButton>
            ))}
            {conversations.length === 0 && (
              <Box p={3} textAlign="center">
                <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.30)' }}>暂无对话</Typography>
              </Box>
            )}
          </List>
        </Box>

        {/* ---- 中间聊天区 ---- */}
        <Box sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: 'rgba(255,255,255,0.12)',
        }}>
          {selected ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              {/* 聊天顶栏 */}
              <Box sx={{
                px: 2, py: 1.25,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexShrink: 0,
                borderBottom: '1px solid rgba(255,255,255,0.20)',
                ...glass.toolbar,
              }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'rgba(0,0,0,0.85)', letterSpacing: '-0.01em' }}>
                  {currentConv?.title || selected}
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.25 }}>
                  <IconButton
                    size="small"
                    onClick={() => {
                      if (showInfoPanel && infoPanelView === 'project') {
                        setShowInfoPanel(false);
                      } else {
                        setInfoPanelView('project');
                        setDetailChar(null);
                        setShowCharFiles(false);
                        setShowInfoPanel(true);
                      }
                    }}
                    title="项目文件"
                    sx={{
                      width: 30, height: 30,
                      color: showInfoPanel && infoPanelView === 'project' ? 'rgba(0,122,255,0.90)' : 'rgba(0,0,0,0.35)',
                      bgcolor: showInfoPanel && infoPanelView === 'project' ? 'rgba(0,122,255,0.12)' : 'transparent',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
                    }}
                  >
                    <FolderIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => {
                      if (showInfoPanel && infoPanelView === 'knowledge') {
                        setShowInfoPanel(false);
                      } else {
                        setInfoPanelView('knowledge');
                        setDetailChar(null);
                        setShowCharFiles(false);
                        setShowInfoPanel(true);
                      }
                    }}
                    title="知识库"
                    sx={{
                      width: 30, height: 30,
                      color: showInfoPanel && infoPanelView === 'knowledge' ? 'rgba(0,122,255,0.90)' : 'rgba(0,0,0,0.35)',
                      bgcolor: showInfoPanel && infoPanelView === 'knowledge' ? 'rgba(0,122,255,0.12)' : 'transparent',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
                    }}
                  >
                    <MenuBookIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => {
                      if (showInfoPanel && infoPanelView === 'info' && !detailChar) {
                        setShowInfoPanel(false);
                      } else {
                        setInfoPanelView('info');
                        setDetailChar(null);
                        setShowCharFiles(false);
                        setShowInfoPanel(true);
                      }
                    }}
                    title="群组信息"
                    sx={{
                      width: 30, height: 30,
                      color: showInfoPanel && infoPanelView === 'info' ? 'rgba(0,122,255,0.90)' : 'rgba(0,0,0,0.35)',
                      bgcolor: showInfoPanel && infoPanelView === 'info' ? 'rgba(0,122,255,0.12)' : 'transparent',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
                    }}
                  >
                    <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Box>
              </Box>

              {/* 消息区 */}
              <Box sx={{ flexGrow: 1, overflow: 'auto', px: 2, py: 1.5 }}>
                {messages.map((msg) => (
                  <Box
                    key={msg.id}
                    sx={{
                      mb: 1.5,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: isMe(msg.sender_id) ? 'flex-end' : 'flex-start',
                    }}
                  >
                    {/* Sender name */}
                    {!isMe(msg.sender_id) && (
                      <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', mb: 0.3, ml: 0.5 }}>
                        {convMembers.find((m) => m.user_id === msg.sender_id)?.display_name || msg.sender_id}
                      </Typography>
                    )}
                    {/* Message bubble */}
                    <Box
                      sx={{
                        maxWidth: '70%',
                        px: 1.5,
                        py: 1,
                        ...(isMe(msg.sender_id) ? glass.bubbleSent : glass.bubbleReceived),
                        color: isMe(msg.sender_id) ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.85)',
                      }}
                    >
                      {msg.content?.text && (
                        <Typography sx={{ fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                          {msg.content.text}
                        </Typography>
                      )}
                      {/* 附件渲染 */}
                      {msg.content?.attachments?.map((att, idx) => (
                        att.mime_type?.startsWith('image/') || att.type === 'image' ? (
                          <Box key={idx} sx={{ mt: 0.5 }}>
                            <Box
                              component="img"
                              src={`/api/web/files/${att.file_hash}`}
                              alt={att.filename}
                              sx={{
                                maxWidth: '100%',
                                maxHeight: 300,
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'block',
                              }}
                              onClick={() => window.open(`/api/web/files/${att.file_hash}`, '_blank')}
                            />
                          </Box>
                        ) : (
                          <Chip
                            key={idx}
                            icon={<InsertDriveFileIcon sx={{ fontSize: 14 }} />}
                            label={`${att.filename} (${formatFileSize(att.size)})`}
                            size="small"
                            sx={{
                              mt: 0.5,
                              cursor: 'pointer',
                              borderRadius: '6px',
                              fontSize: 12,
                              height: 26,
                              bgcolor: isMe(msg.sender_id) ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.06)',
                              color: isMe(msg.sender_id) ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.7)',
                              border: '1px solid ' + (isMe(msg.sender_id) ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.08)'),
                              '& .MuiChip-icon': { color: 'inherit' },
                            }}
                            component="a"
                            href={`/api/web/files/${att.file_hash}`}
                            target="_blank"
                            clickable
                          />
                        )
                      ))}
                    </Box>
                    {/* Timestamp */}
                    <Typography sx={{
                      fontSize: 10,
                      color: 'rgba(0,0,0,0.30)',
                      mt: 0.3,
                      mx: 0.5,
                    }}>
                      {formatTime(msg.created_at)}
                    </Typography>
                  </Box>
                ))}
                {messages.length === 0 && (
                  <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                    <Typography sx={{ fontSize: 13, color: 'rgba(0,0,0,0.25)' }}>暂无消息</Typography>
                  </Box>
                )}
                <div ref={messagesEndRef} />
              </Box>

              {/* 待发送文件预览 */}
              {pendingFiles.length > 0 && (
                <Box sx={{ px: 1.5, pt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.15)' }}>
                  {pendingFiles.map((pf, idx) => (
                    <Chip
                      key={idx}
                      icon={pf.uploading ? <CircularProgress size={14} sx={{ color: 'rgba(0,122,255,0.85)' }} /> : pf.error ? <CloseIcon sx={{ fontSize: 14 }} color="error" /> : pf.previewUrl ? <ImageIcon sx={{ fontSize: 14 }} /> : <InsertDriveFileIcon sx={{ fontSize: 14 }} />}
                      label={pf.file.name}
                      size="small"
                      sx={{
                        borderRadius: '6px',
                        fontSize: 11,
                        height: 24,
                        bgcolor: pf.error ? 'rgba(255,59,48,0.12)' : pf.uploaded ? 'rgba(52,199,89,0.12)' : 'rgba(255,255,255,0.15)',
                        color: pf.error ? 'rgba(255,59,48,0.90)' : pf.uploaded ? 'rgba(52,199,89,0.90)' : 'rgba(0,0,0,0.6)',
                        border: '1px solid ' + (pf.error ? 'rgba(255,59,48,0.20)' : pf.uploaded ? 'rgba(52,199,89,0.20)' : 'rgba(255,255,255,0.20)'),
                        '& .MuiChip-deleteIcon': { fontSize: 14, color: 'inherit', opacity: 0.5, '&:hover': { opacity: 1 } },
                      }}
                      onDelete={() => removePendingFile(idx)}
                      avatar={pf.previewUrl ? (
                        <Avatar src={pf.previewUrl} variant="rounded" sx={{ width: 20, height: 20, borderRadius: '4px' }} />
                      ) : undefined}
                    />
                  ))}
                </Box>
              )}

              {/* 输入区 */}
              <Box sx={{
                p: 1.5,
                display: 'flex',
                gap: 0.75,
                alignItems: 'center',
                flexShrink: 0,
                position: 'relative',
                ...glass.toolbar,
                borderBottom: 'none',
                borderTop: '1px solid rgba(255,255,255,0.20)',
              }}>
                {/* 隐藏的文件输入 */}
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
                  onChange={handleFileSelect}
                />
                <IconButton
                  size="small"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending}
                  title="上传文件"
                  sx={{
                    width: 32, height: 32,
                    color: 'rgba(0,0,0,0.35)',
                    '&:hover': { color: 'rgba(0,122,255,0.85)', bgcolor: 'rgba(0,122,255,0.08)' },
                  }}
                >
                  <AttachFileIcon sx={{ fontSize: 18 }} />
                </IconButton>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="输入消息，@ 可提及成员..."
                  value={input}
                  onChange={handleInputChange}
                  inputRef={inputRef}
                  onKeyDown={(e) => {
                    if (mentionOpen && mentionCandidates.length > 0 && (e.key === 'Tab' || e.key === 'Enter')) {
                      e.preventDefault();
                      handleMentionSelect(mentionCandidates[0]);
                      return;
                    }
                    if (e.key === 'Escape' && mentionOpen) {
                      setMentionOpen(false);
                      return;
                    }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  disabled={sending}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '8px',
                      fontSize: 13,
                      bgcolor: 'rgba(255,255,255,0.35)',
                      backdropFilter: 'blur(10px)',
                      '& fieldset': { border: '1px solid rgba(255,255,255,0.40)' },
                      '&:hover fieldset': { border: '1px solid rgba(255,255,255,0.55)' },
                      '&.Mui-focused fieldset': { border: '1px solid rgba(0,122,255,0.60)', borderWidth: '1px' },
                    },
                    '& .MuiInputBase-input': {
                      py: 1,
                      px: 1.5,
                    },
                    '& .MuiInputBase-input::placeholder': {
                      color: 'rgba(0,0,0,0.30)',
                      opacity: 1,
                    },
                  }}
                />
                <IconButton
                  onClick={handleSend}
                  disabled={sending || (!input.trim() && pendingFiles.filter(pf => pf.uploaded).length === 0)}
                  sx={{
                    width: 32, height: 32,
                    bgcolor: 'rgba(0,122,255,0.80)',
                    backdropFilter: 'blur(10px)',
                    color: 'rgba(255,255,255,0.95)',
                    border: '1px solid rgba(0,122,255,0.30)',
                    boxShadow: '0 2px 8px rgba(0,122,255,0.20)',
                    '&:hover': { bgcolor: 'rgba(0,122,255,0.90)' },
                    '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.15)', color: 'rgba(0,0,0,0.20)', border: '1px solid rgba(255,255,255,0.20)', boxShadow: 'none' },
                  }}
                >
                  {sending ? <CircularProgress size={16} sx={{ color: 'rgba(255,255,255,0.95)' }} /> : <SendIcon sx={{ fontSize: 16 }} />}
                </IconButton>

                {/* @ 提及候选弹出 */}
                {mentionOpen && mentionCandidates.length > 0 && (
                  <ClickAwayListener onClickAway={() => setMentionOpen(false)}>
                    <Paper
                      elevation={0}
                      sx={{
                        position: 'absolute',
                        bottom: '100%',
                        left: 8,
                        mb: 0.5,
                        maxHeight: 200,
                        overflow: 'auto',
                        minWidth: 220,
                        zIndex: 10,
                        borderRadius: '10px',
                        ...glass.thick,
                        boxShadow: '0 8px 40px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.75)',
                      }}
                    >
                      <List dense disablePadding sx={{ py: 0.5 }}>
                        {mentionCandidates.map((m) => (
                          <ListItemButton
                            key={m.user_id}
                            onClick={() => handleMentionSelect(m)}
                            dense
                            sx={{
                              borderRadius: '6px',
                              mx: 0.5,
                              py: 0.5,
                              '&:hover': { bgcolor: 'rgba(0,122,255,0.08)' },
                            }}
                          >
                            <ListItemAvatar sx={{ minWidth: 28 }}>
                              <Avatar sx={{
                                width: 22, height: 22,
                                bgcolor: m.participant_type === 'ai' ? 'rgba(149,97,226,0.80)' : 'rgba(0,122,255,0.80)',
                                fontSize: 11,
                              }}>
                                {m.participant_type === 'ai' ? <SmartToyIcon sx={{ fontSize: 13 }} /> : <PersonIcon sx={{ fontSize: 13 }} />}
                              </Avatar>
                            </ListItemAvatar>
                            <ListItemText
                              primary={m.display_name || m.user_id}
                              primaryTypographyProps={{ fontSize: 12, fontWeight: 500, color: 'rgba(0,0,0,0.85)' }}
                            />
                          </ListItemButton>
                        ))}
                      </List>
                    </Paper>
                  </ClickAwayListener>
                )}
              </Box>
            </Box>
          ) : (
            <Box display="flex" justifyContent="center" alignItems="center" height="100%">
              <Typography sx={{ fontSize: 13, color: 'rgba(0,0,0,0.25)' }}>选择或创建一个对话</Typography>
            </Box>
          )}
        </Box>

        {/* ---- 右侧信息面板 ---- */}
        {selected && showInfoPanel && (
          <Box
            key={`panel-${infoPanelView}-${detailChar?.id || 'none'}-${showCharFiles}`}
            sx={{
              width: (showCharFiles && detailChar?.isAI) || infoPanelView === 'project' || infoPanelView === 'knowledge' ? 480 : 300,
              minWidth: (showCharFiles && detailChar?.isAI) || infoPanelView === 'project' || infoPanelView === 'knowledge' ? 480 : 300,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              ...glass.thin,
              borderRadius: 0,
              borderLeft: '1px solid rgba(255,255,255,0.35)',
              transition: 'width 0.2s ease, min-width 0.2s ease',
            }}
          >
            {infoPanelView === 'project' ? (
              /* 项目文件视图 */
              <>
                <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.30)' }}>
                  <FolderIcon sx={{ fontSize: 17, color: 'rgba(0,122,255,0.85)' }} />
                  <Typography sx={{ flexGrow: 1, fontSize: 13, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>项目文件</Typography>
                </Box>
                <Box sx={{ flexGrow: 1, overflow: 'auto', p: 1 }}>
                  <FileManager
                    baseUrl={`/web/conversations/${selected}/project/files`}
                    archiveUrl={`/web/conversations/${selected}/project/archive`}
                    uploadUrl={`/web/conversations/${selected}/project/upload`}
                  />
                </Box>
              </>
            ) : infoPanelView === 'knowledge' ? (
              /* 知识库文件视图 */
              <>
                <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.30)' }}>
                  <MenuBookIcon sx={{ fontSize: 17, color: 'rgba(0,122,255,0.85)' }} />
                  <Typography sx={{ flexGrow: 1, fontSize: 13, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>知识库</Typography>
                </Box>
                <Box sx={{ flexGrow: 1, overflow: 'auto', p: 1 }}>
                  <FileManager
                    baseUrl={`/web/conversations/${selected}/knowledge/files`}
                    archiveUrl={`/web/conversations/${selected}/knowledge/archive`}
                    uploadUrl={`/web/conversations/${selected}/knowledge/upload`}
                  />
                </Box>
              </>
            ) : detailChar ? (
              showCharFiles && detailChar.isAI ? (
                /* 角色文件管理视图 */
                <>
                  <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.30)' }}>
                    <IconButton
                      size="small"
                      onClick={() => setShowCharFiles(false)}
                      sx={{ width: 26, height: 26, color: 'rgba(0,0,0,0.4)', '&:hover': { color: 'rgba(0,122,255,0.85)' } }}
                    >
                      <ArrowBackIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <Typography sx={{ flexGrow: 1, fontSize: 13, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }} noWrap>
                      {detailChar.name} - 文件
                    </Typography>
                  </Box>
                  <Box sx={{ flexGrow: 1, overflow: 'auto', p: 1 }}>
                    <FileManager
                      baseUrl={`/web/conversations/${selected}/characters/${detailChar.id}/files`}
                      archiveUrl={`/web/conversations/${selected}/characters/${detailChar.id}/archive`}
                      uploadUrl={`/web/conversations/${selected}/characters/${detailChar.id}/upload`}
                      onFileSaved={() => { fetchCharDetail(detailChar.id); fetchConvInfo(selected!); }}
                    />
                  </Box>
                </>
              ) : (
                /* 角色详情视图 */
                <>
                  <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.30)' }}>
                    <IconButton
                      size="small"
                      onClick={() => { setDetailChar(null); setShowCharFiles(false); }}
                      sx={{ width: 26, height: 26, color: 'rgba(0,0,0,0.4)', '&:hover': { color: 'rgba(0,122,255,0.85)' } }}
                    >
                      <ArrowBackIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <Typography sx={{ flexGrow: 1, fontSize: 13, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>详情</Typography>
                    {detailChar.isAI && (
                      <IconButton
                        size="small"
                        onClick={() => setShowCharFiles(true)}
                        title="编辑角色文件"
                        sx={{ width: 26, height: 26, color: 'rgba(0,0,0,0.35)', '&:hover': { color: 'rgba(0,122,255,0.85)' } }}
                      >
                        <EditIcon sx={{ fontSize: 15 }} />
                      </IconButton>
                    )}
                  </Box>
                  <Box sx={{ flexGrow: 1, overflow: 'auto', p: 2.5 }}>
                    <Box sx={{ textAlign: 'center', mb: 2.5 }}>
                      <Avatar sx={{
                        width: 56, height: 56, mx: 'auto', mb: 1,
                        bgcolor: detailChar.isAI ? 'rgba(149,97,226,0.80)' : 'rgba(0,122,255,0.80)',
                        boxShadow: detailChar.isAI
                          ? '0 4px 12px rgba(149,97,226,0.30)'
                          : '0 4px 12px rgba(0,122,255,0.30)',
                      }}>
                        {detailChar.isAI ? <SmartToyIcon sx={{ fontSize: 28 }} /> : <PersonIcon sx={{ fontSize: 28 }} />}
                      </Avatar>
                      <Typography sx={{ fontSize: 15, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>{detailChar.name}</Typography>
                      <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.35)' }}>{detailChar.id}</Typography>
                    </Box>
                    {detailChar.isAI && (
                      <Button
                        fullWidth
                        size="small"
                        startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                        onClick={() => setShowCharFiles(true)}
                        sx={{
                          mb: 2,
                          borderRadius: '8px',
                          textTransform: 'none',
                          fontSize: 12,
                          fontWeight: 500,
                          color: 'rgba(0,122,255,0.90)',
                          bgcolor: 'rgba(0,122,255,0.08)',
                          border: '1px solid rgba(0,122,255,0.15)',
                          '&:hover': { bgcolor: 'rgba(0,122,255,0.14)' },
                        }}
                      >
                        编辑角色文件
                      </Button>
                    )}
                    {detailChar.personality && (
                      <Box sx={{ mb: 2 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>性格</Typography>
                        <Typography sx={{ fontSize: 13, mt: 0.5, color: 'rgba(0,0,0,0.7)', lineHeight: 1.5 }}>{detailChar.personality}</Typography>
                      </Box>
                    )}
                    {detailChar.background && (
                      <Box sx={{ mb: 2 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>背景</Typography>
                        <Typography sx={{ fontSize: 13, mt: 0.5, color: 'rgba(0,0,0,0.7)', lineHeight: 1.5 }}>{detailChar.background}</Typography>
                      </Box>
                    )}
                    {detailChar.speaking_style && (
                      <Box sx={{ mb: 2 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>说话风格</Typography>
                        <Typography sx={{ fontSize: 13, mt: 0.5, color: 'rgba(0,0,0,0.7)', lineHeight: 1.5 }}>{detailChar.speaking_style}</Typography>
                      </Box>
                    )}
                    {detailChar.rules.length > 0 && (
                      <Box sx={{ mb: 2 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>规则</Typography>
                        <Box component="ul" sx={{ pl: 2, mt: 0.5, mb: 0 }}>
                          {detailChar.rules.map((r, i) => (
                            <Typography component="li" key={i} sx={{ fontSize: 13, color: 'rgba(0,0,0,0.7)', lineHeight: 1.5 }}>{r}</Typography>
                          ))}
                        </Box>
                      </Box>
                    )}
                    {!detailChar.personality && !detailChar.background && !detailChar.speaking_style && detailChar.rules.length === 0 && (
                      <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.25)', textAlign: 'center', mt: 2 }}>
                        暂无详细信息
                      </Typography>
                    )}
                  </Box>
                </>
              )
            ) : (
              /* 群组信息视图 */
              <>
                <Box sx={{ px: 2, py: 1.25, flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.30)' }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>群组信息</Typography>
                </Box>
                <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
                  {/* 群组名称 */}
                  <Box sx={{ px: 2, py: 1.5 }}>
                    <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>群组名称</Typography>
                    <Typography sx={{ fontSize: 13, mt: 0.3, color: 'rgba(0,0,0,0.7)' }}>
                      {convMeta?.title || currentConv?.title || selected}
                    </Typography>
                  </Box>
                  <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.30)', mx: 2 }} />
                  {/* 群聊目标 */}
                  {convMeta?.goal && (
                    <>
                      <Box sx={{ px: 2, py: 1.5 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>群聊目标</Typography>
                        <Typography sx={{ fontSize: 13, mt: 0.3, color: 'rgba(0,0,0,0.7)', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{convMeta.goal}</Typography>
                      </Box>
                      <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.30)', mx: 2 }} />
                    </>
                  )}
                  {/* 状态 */}
                  <Box sx={{ px: 2, py: 1.5 }}>
                    <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>状态</Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <Chip
                        label={convMeta?.status || currentConv?.status || 'unknown'}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 11,
                          fontWeight: 500,
                          borderRadius: '6px',
                          bgcolor: (convMeta?.status || currentConv?.status) === 'active' ? 'rgba(52,199,89,0.15)' : 'rgba(255,255,255,0.25)',
                          color: (convMeta?.status || currentConv?.status) === 'active' ? 'rgba(52,199,89,0.90)' : 'rgba(0,0,0,0.5)',
                          border: '1px solid ' + ((convMeta?.status || currentConv?.status) === 'active' ? 'rgba(52,199,89,0.25)' : 'rgba(255,255,255,0.30)'),
                        }}
                      />
                    </Box>
                  </Box>
                  <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.30)', mx: 2 }} />
                  {/* 消息数 */}
                  {convMeta?.message_count != null && (
                    <>
                      <Box sx={{ px: 2, py: 1.5 }}>
                        <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>消息数</Typography>
                        <Typography sx={{ fontSize: 13, mt: 0.3, color: 'rgba(0,0,0,0.7)' }}>{convMeta.message_count}</Typography>
                      </Box>
                      <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.30)', mx: 2 }} />
                    </>
                  )}
                  {/* 成员列表标题 + 添加按钮 */}
                  <Box sx={{ px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography sx={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      成员 ({convMembers.length})
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={handleAddMemberOpen}
                      title="添加成员"
                      sx={{ width: 24, height: 24, color: 'rgba(0,122,255,0.85)', '&:hover': { bgcolor: 'rgba(0,122,255,0.08)' } }}
                    >
                      <PersonAddIcon sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Box>
                  <List dense disablePadding sx={{ px: 0.5 }}>
                    {convMembers.map((m) => (
                      <ListItemButton
                        key={m.user_id}
                        onClick={() => handleViewMember(m)}
                        sx={{
                          borderRadius: '8px',
                          mx: 0.5,
                          mb: 0.25,
                          py: 0.75,
                          transition: 'all 0.15s ease',
                          '&:hover': { bgcolor: 'rgba(255,255,255,0.35)' },
                        }}
                      >
                        <ListItemAvatar sx={{ minWidth: 36 }}>
                          <Avatar sx={{
                            width: 28, height: 28,
                            bgcolor: m.participant_type === 'ai' ? 'rgba(149,97,226,0.80)' : 'rgba(0,122,255,0.80)',
                            fontSize: 12,
                          }}>
                            {m.participant_type === 'ai' ? <SmartToyIcon sx={{ fontSize: 15 }} /> : <PersonIcon sx={{ fontSize: 15 }} />}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={m.display_name || m.user_id}
                          secondary={
                            <Box component="span" sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                              <Chip
                                component="span"
                                label={m.participant_type === 'ai' ? '角色卡机器人' : '用户'}
                                size="small"
                                sx={{
                                  height: 16,
                                  fontSize: 10,
                                  borderRadius: '4px',
                                  bgcolor: m.participant_type === 'ai' ? 'rgba(149,97,226,0.12)' : 'rgba(0,122,255,0.12)',
                                  color: m.participant_type === 'ai' ? 'rgba(149,97,226,0.85)' : 'rgba(0,122,255,0.85)',
                                  border: '1px solid ' + (m.participant_type === 'ai' ? 'rgba(149,97,226,0.20)' : 'rgba(0,122,255,0.20)'),
                                }}
                              />
                              <Chip
                                component="span"
                                label={m.role}
                                size="small"
                                sx={{
                                  height: 16,
                                  fontSize: 10,
                                  borderRadius: '4px',
                                  bgcolor: 'rgba(255,255,255,0.25)',
                                  color: 'rgba(0,0,0,0.4)',
                                  border: '1px solid rgba(255,255,255,0.30)',
                                }}
                              />
                            </Box>
                          }
                          primaryTypographyProps={{ fontSize: 12.5, fontWeight: 500, color: 'rgba(0,0,0,0.85)' }}
                        />
                        {m.user_id !== userId && (
                          <IconButton
                            size="small"
                            onClick={(e) => { e.stopPropagation(); handleRemoveMember(m); }}
                            title="移除成员"
                            sx={{ width: 24, height: 24, ml: 0.5, color: 'rgba(0,0,0,0.2)', '&:hover': { color: 'rgba(255,59,48,0.85)', bgcolor: 'rgba(255,59,48,0.08)' } }}
                          >
                            <PersonRemoveIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        )}
                      </ListItemButton>
                    ))}
                    {convMembers.length === 0 && (
                      <Box p={2} textAlign="center">
                        <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.25)' }}>暂无成员信息</Typography>
                      </Box>
                    )}
                  </List>
                  <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.30)', mx: 2, mt: 1 }} />
                  <Box sx={{ px: 2, py: 1.5 }}>
                    <Button
                      fullWidth
                      size="small"
                      startIcon={<DeleteForeverIcon sx={{ fontSize: 14 }} />}
                      onClick={handleDeleteConversation}
                      sx={{
                        borderRadius: '8px',
                        textTransform: 'none',
                        fontSize: 12,
                        fontWeight: 500,
                        color: 'rgba(255,59,48,0.90)',
                        bgcolor: 'rgba(255,59,48,0.08)',
                        border: '1px solid rgba(255,59,48,0.15)',
                        '&:hover': { bgcolor: 'rgba(255,59,48,0.14)' },
                      }}
                    >
                      删除此对话
                    </Button>
                  </Box>
                </Box>
              </>
            )}
          </Box>
        )}
      </Box>

      {/* ---- 创建对话弹窗 ---- */}
      <Dialog
        open={createOpen}
        onClose={handleCreateClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            ...glass.dialog,
          },
        }}
      >
        <DialogTitle sx={{ pb: 0.5, fontSize: 16, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>新建对话</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '8px !important' }}>
          <TextField
            autoFocus
            label="对话标题"
            placeholder="例如：项目讨论、日常闲聊..."
            fullWidth
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newTitle.trim() && selectedParticipants.length > 0) {
                e.preventDefault();
                handleCreateSubmit();
              }
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                fontSize: 13,
                '& fieldset': { borderColor: 'rgba(255,255,255,0.40)' },
                '&.Mui-focused fieldset': { borderColor: 'rgba(0,122,255,0.60)', borderWidth: '1px' },
              },
              '& .MuiInputLabel-root': { fontSize: 13 },
              '& .MuiInputLabel-root.Mui-focused': { color: 'rgba(0,122,255,0.85)' },
            }}
          />
          <TextField
            label="群聊目标"
            placeholder="例如：完成产品需求文档撰写、讨论技术选型方案..."
            fullWidth
            multiline
            minRows={2}
            maxRows={4}
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                fontSize: 13,
                '& fieldset': { borderColor: 'rgba(255,255,255,0.40)' },
                '&.Mui-focused fieldset': { borderColor: 'rgba(0,122,255,0.60)', borderWidth: '1px' },
              },
              '& .MuiInputLabel-root': { fontSize: 13 },
              '& .MuiInputLabel-root.Mui-focused': { color: 'rgba(0,122,255,0.85)' },
            }}
          />
          <FormControlLabel
            control={
              <Switch
                checked={createProject}
                onChange={(e) => setCreateProject(e.target.checked)}
                sx={{
                  '& .MuiSwitch-switchBase.Mui-checked': { color: 'rgba(0,122,255,0.90)' },
                  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'rgba(0,122,255,0.50)' },
                }}
              />
            }
            label={<Typography sx={{ fontSize: 13 }}>同步创建项目</Typography>}
            sx={{ ml: 0 }}
          />
          {renderParticipantPicker(
            selectedParticipants,
            setSelectedParticipants,
            humanUsers.filter((u) => u.username !== userId),
            aiCharacters,
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={handleCreateClose}
            disabled={creating}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontSize: 13,
              color: 'rgba(0,0,0,0.5)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
            }}
          >
            取消
          </Button>
          <Button
            variant="contained"
            onClick={handleCreateSubmit}
            disabled={!newTitle.trim() || creating}
            startIcon={creating ? <CircularProgress size={16} sx={{ color: 'rgba(255,255,255,0.95)' }} /> : undefined}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontSize: 13,
              fontWeight: 500,
              bgcolor: 'rgba(0,122,255,0.80)',
              boxShadow: '0 2px 8px rgba(0,122,255,0.25)',
              border: '1px solid rgba(0,122,255,0.30)',
              '&:hover': { bgcolor: 'rgba(0,122,255,0.90)', boxShadow: '0 4px 12px rgba(0,122,255,0.30)' },
              '&.Mui-disabled': { bgcolor: 'rgba(0,122,255,0.25)', color: 'rgba(255,255,255,0.60)', border: '1px solid rgba(0,122,255,0.15)' },
            }}
          >
            {creating ? '创建中...' : '创建'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ---- 添加成员弹窗 ---- */}
      <Dialog
        open={addMemberOpen}
        onClose={handleAddMemberClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            ...glass.dialog,
          },
        }}
      >
        <DialogTitle sx={{ pb: 0.5, fontSize: 16, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>添加成员</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '8px !important' }}>
          {renderParticipantPicker(addMemberPicks, setAddMemberPicks, filteredHumans, filteredAIs)}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={handleAddMemberClose}
            disabled={addingMember}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontSize: 13,
              color: 'rgba(0,0,0,0.5)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
            }}
          >
            取消
          </Button>
          <Button
            variant="contained"
            onClick={handleAddMemberSubmit}
            disabled={addMemberPicks.length === 0 || addingMember}
            startIcon={addingMember ? <CircularProgress size={16} sx={{ color: 'rgba(255,255,255,0.95)' }} /> : <PersonAddIcon sx={{ fontSize: 16 }} />}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontSize: 13,
              fontWeight: 500,
              bgcolor: 'rgba(0,122,255,0.80)',
              boxShadow: '0 2px 8px rgba(0,122,255,0.25)',
              border: '1px solid rgba(0,122,255,0.30)',
              '&:hover': { bgcolor: 'rgba(0,122,255,0.90)', boxShadow: '0 4px 12px rgba(0,122,255,0.30)' },
              '&.Mui-disabled': { bgcolor: 'rgba(0,122,255,0.25)', color: 'rgba(255,255,255,0.60)', border: '1px solid rgba(0,122,255,0.15)' },
            }}
          >
            {addingMember ? '添加中...' : `添加 (${addMemberPicks.length})`}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
