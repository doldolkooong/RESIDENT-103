import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { getApiErrorMessage } from '@/services/api/error';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_API_MODE', 'mock');
  vi.stubEnv('VITE_API_BASE_URL', '/api');
  vi.stubEnv('VITE_API_TIMEOUT', '10000');
});

describe('API Error Handling', () => {
  it('handles connection failures', () => {
    const error = new AxiosError('Network error');

    expect(getApiErrorMessage(error)).toBe('서버에 연결할 수 없습니다.');
  });

  it('handles HTTP errors', () => {
    const error = {
      isAxiosError: true,
      response: { status: 503 },
    };

    expect(getApiErrorMessage(error)).toBe('요청에 실패했습니다. (503)');
  });

  it('handles unexpected errors', () => {
    expect(getApiErrorMessage(new Error('Unexpected'))).toBe('예기치 않은 오류가 발생했습니다.');
  });
});

describe('API Client', () => {
  it('uses configured base URL and timeout', async () => {
    const { apiClient } = await import('@/services/api/client');

    expect(apiClient.defaults.baseURL).toBe('/api');
    expect(apiClient.defaults.timeout).toBe(10000);
  });
});

describe('Health API', () => {
  it('returns mock data without network access', async () => {
    const { apiClient } = await import('@/services/api/client');
    const request = vi.spyOn(apiClient, 'get');

    const { getHealth } = await import('@/services/api/health');

    expect(await getHealth()).toEqual({
      status: 'healthy',
      service: 'resident-103-mock',
    });

    expect(request).not.toHaveBeenCalled();
  });

  it('calls the real API in real mode', async () => {
    vi.stubEnv('VITE_API_MODE', 'real');

    const { apiClient } = await import('@/services/api/client');

    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        status: 'healthy',
        service: 'resident-103',
      },
    });

    const { getHealth } = await import('@/services/api/health');

    expect(await getHealth()).toEqual({
      status: 'healthy',
      service: 'resident-103',
    });

    expect(request).toHaveBeenCalledWith('/health');
  });

  it('rejects invalid API responses', async () => {
    vi.stubEnv('VITE_API_MODE', 'real');

    const { apiClient } = await import('@/services/api/client');

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { status: 'invalid' },
    });

    const { getHealth } = await import('@/services/api/health');

    await expect(getHealth()).rejects.toThrow();
  });

  it('propagates network errors', async () => {
    vi.stubEnv('VITE_API_MODE', 'real');

    const { apiClient } = await import('@/services/api/client');

    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('Network error'));

    const { getHealth } = await import('@/services/api/health');

    await expect(getHealth()).rejects.toThrow('Network error');
  });
});
