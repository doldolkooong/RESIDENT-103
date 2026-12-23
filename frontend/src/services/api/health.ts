import { z } from 'zod';
import { env } from '@/constants/env';
import { apiClient } from './client';

const healthSchema = z.object({
  status: z.literal('healthy'),
  service: z.string(),
});

export type HealthResponse = z.infer<typeof healthSchema>;

export async function getHealth(): Promise<HealthResponse> {
  if (env.VITE_API_MODE === 'mock') {
    return {
      status: 'healthy',
      service: 'resident-103-mock',
    };
  }

  const { data } = await apiClient.get<unknown>('/health');

  return healthSchema.parse(data);
}
