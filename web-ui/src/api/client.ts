import axios from 'axios';

const client = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

// 请求拦截器：自动附带 JWT + 日志
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // 记录请求开始时间
  (config as any)._startTime = Date.now();
  const body = config.data ? ` ${JSON.stringify(config.data).slice(0, 200)}` : '';
  console.log(`[API] → ${config.method?.toUpperCase()} ${config.url}${body}`);
  return config;
});

// 响应拦截器：日志 + 401 自动跳转登录
client.interceptors.response.use(
  (response) => {
    const ms = Date.now() - ((response.config as any)._startTime || Date.now());
    console.log(`[API] ← ${response.status} ${response.config.url} (${ms}ms)`);
    return response;
  },
  (error) => {
    const config = error.config || {};
    const ms = Date.now() - ((config as any)._startTime || Date.now());
    const status = error.response?.status || 'NETWORK_ERROR';
    const detail = error.response?.data?.detail || error.message;
    console.error(`[API] ✗ ${status} ${config.url} (${ms}ms) ${detail}`);

    if (error.response?.status === 401 && import.meta.env.PROD) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default client;
