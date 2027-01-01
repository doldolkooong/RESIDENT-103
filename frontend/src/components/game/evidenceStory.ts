import { z } from 'zod';
import type { Evidence } from '@/types/game';

const storySchema = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()),
  links: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() })),
});

export function readStory(item: Evidence) {
  const result = storySchema.safeParse(item.snapshot.story);
  return result.success ? result.data : null;
}
