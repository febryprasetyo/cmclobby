import { mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export async function ensureUploadDir(): Promise<string> {
  const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'videos');
  
  if (!existsSync(uploadDir)) {
    console.log('📁 Creating upload directory:', uploadDir);
    await mkdir(uploadDir, { recursive: true });
  }
  
  return uploadDir;
}
