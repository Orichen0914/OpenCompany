import { useEffect, useState, useRef } from 'react';
import {
  Box,
  Breadcrumbs,
  Button,
  Checkbox,
  IconButton,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  CircularProgress,
  Alert,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CreateNewFolderIcon from '@mui/icons-material/CreateNewFolder';
import FolderZipIcon from '@mui/icons-material/FolderZip';
import FolderIcon from '@mui/icons-material/Folder';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import client from '../api/client';
import { useI18n } from '../i18n';
import FileEditor from './FileEditor';
import { glass } from './LiquidGlass';

interface FileInfo {
  name: string;
  size: number;
  modified: string;
  is_dir: boolean;
}

interface FileManagerProps {
  /** 文件列表 API 基础路径，如 /web/skills/web_search/files */
  baseUrl: string;
  /** 打包下载路径，如 /web/skills/web_search/archive */
  archiveUrl: string;
  /** 批量上传路径，如 /web/skills/web_search/upload */
  uploadUrl: string;
  /** 文件保存后的回调（通知父组件刷新数据） */
  onFileSaved?: () => void;
}

// 前端文本文件扩展名白名单（与后端同步）
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'json', 'yaml', 'yml', 'py', 'js', 'ts', 'jsx', 'tsx',
  'html', 'htm', 'css', 'scss', 'less', 'xml', 'csv', 'log', 'ini',
  'cfg', 'conf', 'toml', 'env', 'sh', 'bat', 'cmd', 'ps1',
  'sql', 'graphql', 'gql', 'vue', 'svelte', 'rb', 'go', 'rs',
  'java', 'kt', 'c', 'cpp', 'h', 'hpp', 'cs', 'swift', 'r',
  'lua', 'pl', 'php', 'dockerfile', 'gitignore', 'editorconfig',
]);

function isTextFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return TEXT_EXTENSIONS.has(ext);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('zh-CN');
  } catch {
    return iso;
  }
}

export default function FileManager({ baseUrl, archiveUrl, uploadUrl, onFileSaved }: FileManagerProps) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [currentPath, setCurrentPath] = useState('');
  const [editingFile, setEditingFile] = useState<{ path: string; name: string } | null>(null);
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // 当前完整请求 URL
  const currentUrl = currentPath ? `${baseUrl}/${currentPath}` : baseUrl;

  const fetchFiles = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await client.get(currentUrl);
      if (!Array.isArray(res.data)) {
        console.error('[FileManager] 响应非数组:', typeof res.data, res.data);
        setError('文件列表接口返回格式异常，请确认后端已重启');
        setFiles([]);
      } else {
        setFiles(res.data);
      }
      setSelected(new Set());
    } catch (err: any) {
      console.error('[FileManager] 获取文件列表失败:', err.response?.data || err.message);
      setError('获取文件列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [baseUrl, currentPath]);

  // 切换到 baseUrl 变化时重置路径
  useEffect(() => {
    setCurrentPath('');
  }, [baseUrl]);

  // 进入子目录
  const navigateToFolder = (folderName: string) => {
    setCurrentPath((prev) => (prev ? `${prev}/${folderName}` : folderName));
  };

  // 面包屑导航
  const pathSegments = currentPath ? currentPath.split('/') : [];

  const navigateToSegment = (index: number) => {
    if (index < 0) {
      setCurrentPath('');
    } else {
      setCurrentPath(pathSegments.slice(0, index + 1).join('/'));
    }
  };

  // 拼接当前路径前缀到文件名
  const fullFilePath = (fileName: string) => (currentPath ? `${currentPath}/${fileName}` : fileName);

  // 批量上传
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      for (let i = 0; i < fileList.length; i++) {
        const f = fileList[i];
        formData.append('files', f);
        const relPath = (f as any).webkitRelativePath || f.name;
        // 在当前路径下上传
        const uploadPath = currentPath ? `${currentPath}/${relPath}` : relPath;
        formData.append('paths', uploadPath);
      }
      await client.post(uploadUrl, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      fetchFiles();
    } catch (err: any) {
      console.error('[FileManager] 上传失败:', err.response?.data || err.message);
      setError('上传失败');
    } finally {
      setUploading(false);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  // 下载单个文件
  const handleDownload = async (fileName: string) => {
    try {
      const res = await client.get(`${baseUrl}/${fullFilePath(fileName)}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('[FileManager] 下载文件失败:', err.response?.data || err.message);
      setError(`下载 ${fileName} 失败`);
    }
  };

  // 打包下载全部
  const handleDownloadAll = async () => {
    try {
      const res = await client.get(archiveUrl, { responseType: 'blob' });
      const disposition = res.headers['content-disposition'] || '';
      const match = disposition.match(/filename="?(.+?)"?$/);
      const filename = match ? match[1] : 'archive.zip';
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('[FileManager] 打包下载失败:', err.response?.data || err.message);
      setError('打包下载失败');
    }
  };

  // 删除单个文件
  const handleDelete = async (fileName: string) => {
    if (!confirm(`${t('file.deleteFileConfirm')} "${fileName}"?`)) return;
    try {
      await client.delete(`${baseUrl}/${fullFilePath(fileName)}`);
      fetchFiles();
    } catch (err: any) {
      console.error('[FileManager] 删除文件失败:', err.response?.data || err.message);
      setError(`删除 ${fileName} 失败`);
    }
  };

  // 批量删除
  const handleDeleteSelected = async () => {
    if (selected.size === 0) return;
    if (!confirm(`${t('file.deleteBatchConfirm')} ${selected.size} ${t('file.items')}`)) return;
    setError('');
    let failed = 0;
    for (const name of selected) {
      try {
        await client.delete(`${baseUrl}/${fullFilePath(name)}`);
      } catch {
        failed++;
      }
    }
    if (failed > 0) setError(`${failed} 个文件删除失败`);
    fetchFiles();
  };

  // 打开编辑器
  const handleEdit = (fileName: string) => {
    setEditingFile({ path: fullFilePath(fileName), name: fileName });
  };

  const toggleSelect = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const nonDirFiles = files.filter((f) => !f.is_dir);
    if (selected.size === nonDirFiles.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(nonDirFiles.map((f) => f.name)));
    }
  };

  const nonDirFiles = files.filter((f) => !f.is_dir);
  const allSelected = nonDirFiles.length > 0 && selected.size === nonDirFiles.length;

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={2}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  /* ── Shared button style for toolbar ── */
  const toolbarButtonSx = {
    fontSize: '11px',
    textTransform: 'none',
    color: 'rgba(0,0,0,0.75)',
    bgcolor: 'rgba(255,255,255,0.40)',
    border: '1px solid rgba(255,255,255,0.55)',
    borderRadius: '6px',
    px: 1.25,
    py: 0.25,
    minHeight: 0,
    lineHeight: 1.4,
    boxShadow: '0 0.5px 1px rgba(0,0,0,0.05)',
    '&:hover': {
      bgcolor: 'rgba(255,255,255,0.60)',
      borderColor: 'rgba(255,255,255,0.70)',
    },
  } as const;

  return (
    <Box
      sx={{
        ...glass.panel,
        overflow: 'hidden',
      }}
    >
      {/* Toolbar */}
      <Box
        display="flex"
        alignItems="center"
        gap={0.75}
        px={1.5}
        py={0.75}
        flexWrap="wrap"
        sx={{
          bgcolor: 'rgba(255,255,255,0.25)',
          borderBottom: '1px solid rgba(255,255,255,0.35)',
        }}
      >
        <Typography
          sx={{
            mr: 'auto',
            fontSize: '12px',
            fontWeight: 600,
            color: 'rgba(0,0,0,0.85)',
            letterSpacing: '-0.01em',
          }}
        >
          {t('file.title')}
        </Typography>

        <Button
          size="small"
          startIcon={<UploadFileIcon sx={{ fontSize: '14px !important' }} />}
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          sx={toolbarButtonSx}
        >
          {t('file.upload')}
        </Button>
        <Button
          size="small"
          startIcon={<CreateNewFolderIcon sx={{ fontSize: '14px !important' }} />}
          onClick={() => folderInputRef.current?.click()}
          disabled={uploading}
          sx={toolbarButtonSx}
        >
          {t('file.uploadFolder')}
        </Button>
        <Button
          size="small"
          startIcon={<FolderZipIcon sx={{ fontSize: '14px !important' }} />}
          onClick={handleDownloadAll}
          sx={toolbarButtonSx}
        >
          {t('file.downloadAll')}
        </Button>
        {selected.size > 0 && (
          <Button
            size="small"
            startIcon={<DeleteIcon sx={{ fontSize: '14px !important' }} />}
            onClick={handleDeleteSelected}
            sx={{
              fontSize: '11px',
              textTransform: 'none',
              color: 'rgba(220,50,40,0.9)',
              bgcolor: 'rgba(255,255,255,0.40)',
              border: '1px solid rgba(220,50,40,0.45)',
              borderRadius: '6px',
              px: 1.25,
              py: 0.25,
              minHeight: 0,
              lineHeight: 1.4,
              boxShadow: '0 0.5px 1px rgba(0,0,0,0.05)',
              '&:hover': {
                bgcolor: 'rgba(255,230,230,0.50)',
                borderColor: 'rgba(220,50,40,0.60)',
              },
            }}
          >
            {`${t('common.delete')}(${selected.size})`}
          </Button>
        )}

        {/* 隐藏的 input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={handleUpload}
        />
        <input
          ref={folderInputRef}
          type="file"
          hidden
          onChange={handleUpload}
          {...{ webkitdirectory: '', directory: '' } as any}
        />
      </Box>

      {/* 面包屑导航 */}
      {currentPath && (
        <Box
          sx={{
            px: 1.5,
            py: 0.75,
            borderBottom: '1px solid rgba(255,255,255,0.35)',
            bgcolor: 'rgba(255,255,255,0.18)',
          }}
        >
          <Breadcrumbs
            separator={
              <Typography sx={{ fontSize: '10px', color: 'rgba(0,0,0,0.25)', mx: -0.25 }}>/</Typography>
            }
          >
            <Link
              component="button"
              underline="none"
              onClick={() => navigateToSegment(-1)}
              sx={{
                fontSize: '12px',
                color: 'rgba(0,122,255,0.85)',
                fontWeight: 400,
                '&:hover': { color: 'rgba(0,86,204,0.9)' },
              }}
            >
              {t('file.root')}
            </Link>
            {pathSegments.map((seg, i) =>
              i < pathSegments.length - 1 ? (
                <Link
                  key={i}
                  component="button"
                  underline="none"
                  onClick={() => navigateToSegment(i)}
                  sx={{
                    fontSize: '12px',
                    color: 'rgba(0,122,255,0.85)',
                    fontWeight: 400,
                    '&:hover': { color: 'rgba(0,86,204,0.9)' },
                  }}
                >
                  {seg}
                </Link>
              ) : (
                <Typography
                  key={i}
                  sx={{ fontSize: '12px', color: 'rgba(0,0,0,0.85)', fontWeight: 500 }}
                >
                  {seg}
                </Typography>
              )
            )}
          </Breadcrumbs>
        </Box>
      )}

      {uploading && (
        <Box
          display="flex"
          alignItems="center"
          gap={1}
          px={1.5}
          py={0.75}
          sx={{ borderBottom: '1px solid rgba(255,255,255,0.35)' }}
        >
          <CircularProgress size={14} sx={{ color: 'rgba(0,122,255,0.85)' }} />
          <Typography sx={{ fontSize: '11px', color: 'rgba(0,0,0,0.45)' }}>{t('file.uploading')}</Typography>
        </Box>
      )}

      {error && (
        <Alert
          severity="error"
          onClose={() => setError('')}
          sx={{
            borderRadius: 0,
            borderBottom: '1px solid rgba(255,255,255,0.35)',
            fontSize: '11px',
            py: 0.25,
            '& .MuiAlert-icon': { fontSize: '16px' },
          }}
        >
          {error}
        </Alert>
      )}

      {/* File table */}
      <Box>
        <Table size="small">
          <TableHead>
            <TableRow
              sx={{
                bgcolor: 'rgba(255,255,255,0.22)',
                '& .MuiTableCell-head': {
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.40)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  borderBottom: '1px solid rgba(255,255,255,0.35)',
                  py: 0.75,
                  lineHeight: 1.2,
                },
              }}
            >
              <TableCell padding="checkbox" sx={{ width: 36 }}>
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selected.size > 0 && !allSelected}
                  onChange={toggleSelectAll}
                  sx={{
                    p: 0.25,
                    '& .MuiSvgIcon-root': { fontSize: '16px' },
                  }}
                />
              </TableCell>
              <TableCell>{t('file.name')}</TableCell>
              <TableCell align="right" sx={{ width: 80 }}>{t('file.size')}</TableCell>
              <TableCell sx={{ width: 150 }}>{t('file.modified')}</TableCell>
              <TableCell align="center" sx={{ width: 100 }}>{t('file.actions')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {files.map((f, index) => (
              <TableRow
                key={f.name}
                sx={{
                  height: 36,
                  bgcolor: index % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.15)',
                  '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.30)',
                  },
                  ...(selected.has(f.name) && {
                    bgcolor: 'rgba(0,122,255,0.12) !important',
                  }),
                  '& .MuiTableCell-root': {
                    borderBottom: '1px solid rgba(255,255,255,0.20)',
                    py: 0,
                  },
                }}
              >
                <TableCell padding="checkbox" sx={{ width: 36 }}>
                  {!f.is_dir && (
                    <Checkbox
                      size="small"
                      checked={selected.has(f.name)}
                      onChange={() => toggleSelect(f.name)}
                      sx={{
                        p: 0.25,
                        '& .MuiSvgIcon-root': { fontSize: '16px' },
                      }}
                    />
                  )}
                </TableCell>
                <TableCell>
                  <Box display="flex" alignItems="center" gap={0.75}>
                    {f.is_dir ? (
                      <FolderIcon sx={{ fontSize: 16, color: 'rgba(0,122,255,0.80)' }} />
                    ) : (
                      <InsertDriveFileIcon sx={{ fontSize: 16, color: 'rgba(0,0,0,0.35)' }} />
                    )}
                    {f.is_dir ? (
                      <Link
                        component="button"
                        underline="none"
                        onClick={() => navigateToFolder(f.name)}
                        sx={{
                          textAlign: 'left',
                          fontSize: '12px',
                          color: 'rgba(0,0,0,0.85)',
                          fontWeight: 500,
                          '&:hover': { color: 'rgba(0,122,255,0.85)' },
                        }}
                      >
                        {f.name}
                      </Link>
                    ) : isTextFile(f.name) ? (
                      <Link
                        component="button"
                        underline="none"
                        onClick={() => handleEdit(f.name)}
                        sx={{
                          textAlign: 'left',
                          fontSize: '12px',
                          color: 'rgba(0,0,0,0.85)',
                          '&:hover': { color: 'rgba(0,122,255,0.85)' },
                        }}
                      >
                        {f.name}
                      </Link>
                    ) : (
                      <Typography sx={{ fontSize: '12px', color: 'rgba(0,0,0,0.85)' }}>
                        {f.name}
                      </Typography>
                    )}
                  </Box>
                </TableCell>
                <TableCell align="right">
                  <Typography sx={{ fontSize: '11px', color: 'rgba(0,0,0,0.40)' }}>
                    {f.is_dir ? '--' : formatSize(f.size)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography sx={{ fontSize: '11px', color: 'rgba(0,0,0,0.40)' }}>
                    {formatTime(f.modified)}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  {!f.is_dir && (
                    <Box display="flex" justifyContent="center" gap={0}>
                      {isTextFile(f.name) && (
                        <IconButton
                          size="small"
                          onClick={() => handleEdit(f.name)}
                          title={t('file.edit')}
                          sx={{
                            p: 0.5,
                            color: 'rgba(0,0,0,0.30)',
                            '&:hover': { color: 'rgba(0,122,255,0.85)', bgcolor: 'transparent' },
                          }}
                        >
                          <EditIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      )}
                      <IconButton
                        size="small"
                        onClick={() => handleDownload(f.name)}
                        title={t('file.download')}
                        sx={{
                          p: 0.5,
                          color: 'rgba(0,0,0,0.30)',
                          '&:hover': { color: 'rgba(0,122,255,0.85)', bgcolor: 'transparent' },
                        }}
                      >
                        <DownloadIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => handleDelete(f.name)}
                        title={t('common.delete')}
                        sx={{
                          p: 0.5,
                          color: 'rgba(0,0,0,0.30)',
                          '&:hover': { color: 'rgba(220,50,40,0.85)', bgcolor: 'transparent' },
                        }}
                      >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Box>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {files.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                  <Typography sx={{ fontSize: '12px', color: 'rgba(0,0,0,0.40)' }}>{t('file.empty')}</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      {/* 文件编辑器弹窗 */}
      {editingFile && (
        <FileEditor
          baseUrl={baseUrl}
          filePath={editingFile.path}
          fileName={editingFile.name}
          onClose={() => setEditingFile(null)}
          onSaved={() => { fetchFiles(); onFileSaved?.(); }}
        />
      )}
    </Box>
  );
}
