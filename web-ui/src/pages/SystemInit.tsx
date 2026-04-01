import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  IconButton,
  Alert,
  CircularProgress,
  Grid,
  Autocomplete,
  Divider,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { glass } from '../components/LiquidGlass';
import { useI18n } from '../i18n';

// 预设的 Provider 列表及其默认 Base URL
const PROVIDER_PRESETS: { label: string; base_url: string }[] = [
  // 阿里系
  { label: 'dashscope (通义千问)', base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  // OpenAI
  { label: 'openai', base_url: 'https://api.openai.com/v1' },
  // DeepSeek
  { label: 'deepseek', base_url: 'https://api.deepseek.com' },
  // 智谱 (GLM)
  { label: 'zhipu (智谱)', base_url: 'https://open.bigmodel.cn/api/paas/v4' },
  // Kimi (月之暗面)
  { label: 'moonshot (Kimi)', base_url: 'https://api.moonshot.cn/v1' },
  // 百川
  { label: 'baichuan (百川)', base_url: 'https://api.baichuan-ai.com/v1' },
  // MiniMax
  { label: 'minimax', base_url: 'https://api.minimax.chat/v1' },
  // 硅基流动
  { label: 'siliconflow (硅基流动)', base_url: 'https://api.siliconflow.cn/v1' },
  // 零一万物
  { label: 'lingyiwanwu (零一万物)', base_url: 'https://api.lingyiwanwu.com/v1' },
  // 讯飞星火
  { label: 'spark (讯飞星火)', base_url: 'https://spark-api-open.xf-yun.com/v1' },
  // 腾讯混元
  { label: 'hunyuan (腾讯混元)', base_url: 'https://api.hunyuan.cloud.tencent.com/v1' },
  // 字节豆包
  { label: 'doubao (字节豆包)', base_url: 'https://ark.cn-beijing.volces.com/api/v3' },
  // Anthropic
  { label: 'anthropic (Claude)', base_url: 'https://api.anthropic.com/v1' },
  // Google Gemini
  { label: 'gemini (Google)', base_url: 'https://generativelanguage.googleapis.com/v1beta' },
  // Groq
  { label: 'groq', base_url: 'https://api.groq.com/openai/v1' },
  // Together AI
  { label: 'together', base_url: 'https://api.together.xyz/v1' },
  // Ollama (本地部署)
  { label: 'ollama (本地)', base_url: 'http://localhost:11434/v1' },
];
import client from '../api/client';

interface ModelConfig {
  provider: string;
  api_key: string;
  base_url: string;
  model_name: string;
}

interface InitData {
  company_name: string;
  slogan: string;
  goal: string;
  models: ModelConfig[];
}

const emptyModel: ModelConfig = { provider: '', api_key: '', base_url: '', model_name: '' };

// Liquid glass section header style
const sectionHeaderSx = {
  fontSize: '11px',
  fontWeight: 600,
  color: 'rgba(0,0,0,0.38)',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.06em',
  mb: 1.5,
};

export default function SystemInit() {
  const { t } = useI18n();
  const [data, setData] = useState<InitData>({
    company_name: '',
    slogan: '',
    goal: '',
    models: [{ ...emptyModel }],
  });
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    client.get('/web/system/init').then((res) => {
      if (res.data.initialized && res.data.data) {
        setData(res.data.data);
        setInitialized(true);
      }
    }).finally(() => setLoading(false));
  }, []);

  const updateField = (field: keyof InitData, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const updateModel = (index: number, field: keyof ModelConfig, value: string) => {
    setData((prev) => {
      const models = [...prev.models];
      models[index] = { ...models[index], [field]: value };
      return { ...prev, models };
    });
  };

  const addModel = () => {
    setData((prev) => ({ ...prev, models: [...prev.models, { ...emptyModel }] }));
  };

  const removeModel = (index: number) => {
    setData((prev) => ({
      ...prev,
      models: prev.models.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await client.post('/web/system/init', data);
      setInitialized(true);
      setMessage({ type: 'success', text: t('init.saveSuccess') });
    } catch (err: any) {
      console.error('[SystemInit] 保存失败:', err.response?.data || err.message);
      setMessage({ type: 'error', text: err.response?.data?.detail || t('init.saveError') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" mt={4}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        maxWidth: 680,
        mx: 'auto',
        py: 4,
        px: 3,
      }}
    >
      {/* Page title */}
      <Typography
        sx={{
          fontSize: '20px',
          fontWeight: 600,
          color: 'rgba(0,0,0,0.85)',
          mb: 0.5,
        }}
      >
        {initialized ? t('init.title') : t('init.titleNew')}
      </Typography>
      <Typography
        sx={{
          fontSize: '13px',
          color: 'rgba(0,0,0,0.4)',
          mb: 3,
        }}
      >
        {initialized ? t('init.subtitle') : t('init.subtitleNew')}
      </Typography>

      {message && (
        <Alert
          severity={message.type}
          onClose={() => setMessage(null)}
          sx={{
            mb: 3,
            ...glass.thin,
            borderColor: message.type === 'success' ? 'rgba(52,199,89,0.3)' : 'rgba(255,59,48,0.3)',
          }}
        >
          {message.text}
        </Alert>
      )}

      {/* Basic Info Section */}
      <Box sx={{ mb: 3 }}>
        <Typography sx={sectionHeaderSx}>{t('init.basicInfo')}</Typography>
        <Box
          sx={{
            ...glass.panel,
            p: '24px',
          }}
        >
          <TextField
            label={t('init.companyName')}
            fullWidth
            size="small"
            value={data.company_name}
            onChange={(e) => updateField('company_name', e.target.value)}
            sx={{ mb: 2 }}
          />
          <TextField
            label={t('init.slogan')}
            fullWidth
            size="small"
            value={data.slogan}
            onChange={(e) => updateField('slogan', e.target.value)}
            sx={{ mb: 2 }}
          />
          <TextField
            label={t('init.goal')}
            fullWidth
            size="small"
            multiline
            rows={3}
            value={data.goal}
            onChange={(e) => updateField('goal', e.target.value)}
          />
        </Box>
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.40)', mb: 3 }} />

      {/* Model API Config Section */}
      <Box sx={{ mb: 3 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 1.5,
          }}
        >
          <Typography sx={sectionHeaderSx}>{t('init.modelConfig')}</Typography>
          <Button
            startIcon={<AddIcon sx={{ fontSize: '14px !important' }} />}
            onClick={addModel}
            size="small"
            sx={{
              fontSize: '12px',
              fontWeight: 500,
              color: 'rgba(0,0,0,0.5)',
              textTransform: 'none',
              px: 1.5,
              py: 0.5,
              borderRadius: '6px',
              border: '1px solid rgba(255,255,255,0.40)',
              bgcolor: 'transparent',
              '&:hover': {
                bgcolor: 'rgba(255,255,255,0.22)',
                borderColor: 'rgba(255,255,255,0.55)',
              },
            }}
          >
            {t('init.addModel')}
          </Button>
        </Box>

        <Box
          sx={{
            ...glass.panel,
            overflow: 'hidden',
          }}
        >
          {data.models.map((model, idx) => (
            <Box key={idx}>
              {idx > 0 && (
                <Divider sx={{ borderColor: 'rgba(255,255,255,0.40)' }} />
              )}
              <Box
                sx={{
                  p: '16px 24px',
                  background: idx % 2 === 1 ? 'rgba(255,255,255,0.25)' : 'transparent',
                  border: idx % 2 === 1 ? '1px solid rgba(255,255,255,0.35)' : 'none',
                  borderRadius: '10px',
                  m: idx % 2 === 1 ? '4px' : 0,
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 1.5,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'rgba(0,0,0,0.65)',
                    }}
                  >
                    {`${t('init.model')} ${idx + 1}`}
                  </Typography>
                  {data.models.length > 1 && (
                    <IconButton
                      size="small"
                      onClick={() => removeModel(idx)}
                      sx={{
                        color: 'rgba(0,0,0,0.3)',
                        '&:hover': {
                          color: 'rgba(255,59,48,0.7)',
                          bgcolor: 'rgba(255,59,48,0.06)',
                        },
                      }}
                    >
                      <DeleteIcon sx={{ fontSize: '16px' }} />
                    </IconButton>
                  )}
                </Box>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      freeSolo
                      options={PROVIDER_PRESETS.map((p) => p.label)}
                      value={model.provider || null}
                      onChange={(_e, newValue) => {
                        const provider = newValue || '';
                        updateModel(idx, 'provider', provider);
                        // 选择预设时自动填充 base_url
                        const preset = PROVIDER_PRESETS.find((p) => p.label === provider);
                        if (preset) {
                          updateModel(idx, 'base_url', preset.base_url);
                        }
                      }}
                      onInputChange={(_e, newInput, reason) => {
                        if (reason === 'input') {
                          updateModel(idx, 'provider', newInput);
                        }
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Provider"
                          size="small"
                          placeholder={t('init.providerPlaceholder')}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Model Name"
                      fullWidth
                      size="small"
                      value={model.model_name}
                      onChange={(e) => updateModel(idx, 'model_name', e.target.value)}
                      placeholder="qwen-plus"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="API Key"
                      fullWidth
                      size="small"
                      type="password"
                      value={model.api_key}
                      onChange={(e) => updateModel(idx, 'api_key', e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Base URL"
                      fullWidth
                      size="small"
                      value={model.base_url}
                      onChange={(e) => updateModel(idx, 'base_url', e.target.value)}
                      placeholder="https://..."
                    />
                  </Grid>
                </Grid>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Save button */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1 }}>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving}
          disableElevation
          sx={{
            borderRadius: '8px',
            textTransform: 'none',
            fontWeight: 500,
            fontSize: '14px',
            px: 3,
            py: 1,
            bgcolor: 'rgba(0,122,255,1)',
            '&:hover': {
              bgcolor: 'rgba(0,108,228,1)',
            },
            '&.Mui-disabled': {
              bgcolor: 'rgba(0,122,255,0.4)',
              color: '#fff',
            },
          }}
        >
          {saving ? <CircularProgress size={20} sx={{ color: '#fff' }} /> : initialized ? t('init.update') : t('init.initialize')}
        </Button>
      </Box>
    </Box>
  );
}
