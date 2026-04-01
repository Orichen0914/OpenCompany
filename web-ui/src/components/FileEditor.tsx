import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Alert,
  Box,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { EditorView, keymap } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { basicSetup } from 'codemirror';
import { json } from '@codemirror/lang-json';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { markdown } from '@codemirror/lang-markdown';
import client from '../api/client';
import { glass } from './LiquidGlass';

interface FileEditorProps {
  baseUrl: string;
  filePath: string;
  fileName: string;
  onClose: () => void;
  onSaved?: () => void;
}

/** 根据文件扩展名返回 CodeMirror 语言插件 */
function getLanguageExtension(fileName: string) {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'json': return json();
    case 'py': return python();
    case 'js': case 'jsx': case 'ts': case 'tsx': return javascript({ jsx: true, typescript: ext.startsWith('t') });
    case 'html': case 'htm': return html();
    case 'css': case 'scss': case 'less': return css();
    case 'xml': case 'svg': return xml();
    case 'yaml': case 'yml': return yaml();
    case 'md': case 'markdown': return markdown();
    default: return null;
  }
}

export default function FileEditor({ baseUrl, filePath, fileName, onClose, onSaved }: FileEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [encoding, setEncoding] = useState('utf-8');
  const [originalContent, setOriginalContent] = useState('');
  const [dirty, setDirty] = useState(false);

  // 获取当前编辑器内容
  const getContent = useCallback(() => {
    return viewRef.current?.state.doc.toString() || '';
  }, []);

  // 保存文件
  const handleSave = useCallback(async () => {
    const content = getContent();
    setSaving(true);
    setError('');
    try {
      await client.put(`${baseUrl}/${filePath}`, { content, encoding });
      setOriginalContent(content);
      setDirty(false);
      onSaved?.();
    } catch (err: any) {
      setError(err.response?.data?.detail || '保存失败');
    } finally {
      setSaving(false);
    }
  }, [baseUrl, filePath, encoding, getContent, onSaved]);

  // 关闭前脏检查
  const handleClose = useCallback(() => {
    if (dirty) {
      if (!confirm('有未保存的修改，确定关闭？')) return;
    }
    onClose();
  }, [dirty, onClose]);

  // 加载文件内容
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await client.get(`${baseUrl}/${filePath}`, { params: { action: 'content' } });
        if (cancelled) return;
        const { content, encoding: enc } = res.data;
        setEncoding(enc);
        setOriginalContent(content);
      } catch (err: any) {
        if (!cancelled) setError(err.response?.data?.detail || '加载文件失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [baseUrl, filePath, fileName]);

  // loading 结束、editorRef 可用后初始化 CodeMirror
  useEffect(() => {
    if (loading || error || !editorRef.current) return;

    const langExt = getLanguageExtension(fileName);
    const extensions = [
      basicSetup,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          setDirty(true);
        }
      }),
      keymap.of([{
        key: 'Mod-s',
        run: () => {
          editorRef.current?.dispatchEvent(new CustomEvent('editor-save'));
          return true;
        },
      }]),
    ];
    if (langExt) extensions.push(langExt);

    const state = EditorState.create({ doc: originalContent, extensions });
    if (viewRef.current) viewRef.current.destroy();
    viewRef.current = new EditorView({ state, parent: editorRef.current });

    return () => { viewRef.current?.destroy(); viewRef.current = null; };
  }, [loading, error, originalContent, fileName]);

  // 监听 Ctrl+S 自定义事件
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const handler = () => { handleSave(); };
    el.addEventListener('editor-save', handler);
    return () => el.removeEventListener('editor-save', handler);
  }, [handleSave]);

  return (
    <Dialog
      open
      fullWidth
      maxWidth="lg"
      onClose={handleClose}
      PaperProps={{
        sx: {
          ...glass.dialog,
          overflow: 'hidden',
        },
      }}
    >
      {/* macOS-style title bar */}
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 44,
          minHeight: 44,
          px: 2,
          py: 0,
          bgcolor: 'rgba(255,255,255,0.25)',
          borderBottom: '1px solid rgba(255,255,255,0.35)',
          userSelect: 'none',
        }}
      >
        <Typography
          component="span"
          noWrap
          sx={{
            fontSize: 13,
            fontWeight: 600,
            color: 'rgba(29,29,31,0.90)',
            letterSpacing: '-0.01em',
            fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
          }}
        >
          {fileName}{dirty ? ' — Edited' : ''}
        </Typography>
        <Box
          component="span"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            px: 1,
            py: 0.25,
            borderRadius: '4px',
            ...glass.chip,
            fontSize: 11,
            fontWeight: 500,
            color: 'rgba(134,134,139,0.90)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
            letterSpacing: '0.02em',
            textTransform: 'uppercase',
          }}
        >
          {encoding}
        </Box>
      </DialogTitle>

      {/* Editor content area */}
      <DialogContent
        dividers={false}
        sx={{
          p: 0,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 460,
          bgcolor: 'rgba(255,255,255,0.50)',
          borderBottom: '1px solid rgba(255,255,255,0.35)',
        }}
      >
        {loading ? (
          <Box
            display="flex"
            justifyContent="center"
            alignItems="center"
            flex={1}
            sx={{ bgcolor: 'rgba(255,255,255,0.50)' }}
          >
            <CircularProgress
              size={28}
              thickness={3}
              sx={{ color: 'rgba(0,122,255,0.85)' }}
            />
          </Box>
        ) : error ? (
          <Box sx={{ p: 2 }}>
            <Alert
              severity="error"
              variant="outlined"
              sx={{
                borderRadius: '8px',
                fontSize: 13,
                fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
                '& .MuiAlert-icon': { fontSize: 18 },
              }}
            >
              {error}
            </Alert>
          </Box>
        ) : (
          <Box
            ref={editorRef}
            sx={{
              flex: 1,
              overflow: 'auto',
              bgcolor: 'rgba(255,255,255,0.50)',
              '& .cm-editor': {
                height: '100%',
                fontSize: 13,
                fontFamily: '"SF Mono", "Menlo", "Monaco", "Courier New", monospace',
              },
              '& .cm-scroller': { overflow: 'auto' },
              '& .cm-focused': { outline: 'none' },
              '& .cm-activeLine': { bgcolor: 'rgba(0,122,255,0.04)' },
              '& .cm-gutters': {
                bgcolor: 'rgba(255,255,255,0.30)',
                borderRight: '1px solid rgba(255,255,255,0.35)',
                color: 'rgba(199,199,204,0.90)',
                fontSize: 12,
              },
            }}
          />
        )}
      </DialogContent>

      {/* macOS-style action bar */}
      <DialogActions
        sx={{
          px: 2,
          py: 1.25,
          bgcolor: 'rgba(255,255,255,0.25)',
          gap: 1,
        }}
      >
        <Button
          onClick={handleClose}
          sx={{
            textTransform: 'none',
            fontSize: 13,
            fontWeight: 500,
            color: 'rgba(134,134,139,0.90)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
            px: 2,
            minWidth: 'auto',
            '&:hover': {
              bgcolor: 'rgba(0,0,0,0.04)',
              color: 'rgba(29,29,31,0.90)',
            },
          }}
        >
          Close
        </Button>
        <Button
          variant="contained"
          disableElevation
          startIcon={saving ? <CircularProgress size={14} thickness={3} sx={{ color: 'rgba(255,255,255,0.95)' }} /> : <SaveIcon sx={{ fontSize: '16px !important' }} />}
          onClick={handleSave}
          disabled={loading || saving || !!error}
          sx={{
            textTransform: 'none',
            fontSize: 13,
            fontWeight: 600,
            fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
            bgcolor: 'rgba(0,122,255,0.85)',
            borderRadius: '6px',
            px: 2.5,
            py: 0.625,
            minHeight: 32,
            boxShadow: '0 0.5px 1px rgba(0,0,0,0.10)',
            '&:hover': {
              bgcolor: 'rgba(0,113,227,0.90)',
            },
            '&.Mui-disabled': {
              bgcolor: 'rgba(0,122,255,0.35)',
              color: 'rgba(255,255,255,0.60)',
            },
          }}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
