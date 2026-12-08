import { handleUpload } from '@/lib/media/upload-handler';

export const runtime = 'nodejs';

/** A writer's picture for an article (see `handleUpload`). */
export function POST(request: Request) {
  return handleUpload(request);
}
