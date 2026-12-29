import axios from 'axios';
import { env } from '@/constants/env';

export const apiClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: env.VITE_API_TIMEOUT,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((request) => {
  if (request.method === 'post' && request.url === '/v1/sessions') {
    request.headers.set('Idempotency-Key', crypto.randomUUID(), false);
  }
  return request;
});
