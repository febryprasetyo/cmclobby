import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    console.log('📤 Upload request received');
    
    const data = await request.formData();
    const files: File[] = data.getAll('videos') as File[];
    
    console.log('📁 Files received:', files.length);
    
    if (!files || files.length === 0) {
      console.log('❌ No files in request');
      return NextResponse.json({ 
        success: false, 
        error: 'Tidak ada file yang diupload' 
      }, { status: 400 });
    }

    // Create upload directory
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'videos');
    console.log('📂 Upload directory:', uploadDir);
    
    if (!existsSync(uploadDir)) {
      console.log('📁 Creating upload directory...');
      await mkdir(uploadDir, { recursive: true });
    }

    const uploadedVideos = [];
    const errors = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log(`🎬 Processing file ${i + 1}/${files.length}: ${file.name}`);
      
      // Validate file type
      if (!file.type.startsWith('video/')) {
        console.log(`⚠️ Skipping non-video file: ${file.name} (${file.type})`);
        errors.push(`${file.name} is not a video file`);
        continue;
      }

      // Validate file size (max 100MB)
      const maxSize = 1000 * 1024 * 1024; // 100MB
      if (file.size > maxSize) {
        console.log(`⚠️ File too large: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)}MB)`);
        errors.push(`${file.name} is too large (max 100MB)`);
        continue;
      }

      try {
        const fileExtension = path.extname(file.name);
        const uniqueFilename = `${uuidv4()}${fileExtension}`;
        const filePath = path.join(uploadDir, uniqueFilename);
        const publicPath = `/uploads/videos/${uniqueFilename}`;

        // Write file
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        await writeFile(filePath, buffer);
        
        console.log(`✅ File written: ${uniqueFilename}`);

        // Save to database
        const videoRecord = await prisma.video.create({
          data: {
            title: file.name.replace(fileExtension, ''),
            filename: uniqueFilename,
            originalName: file.name,
            mimetype: file.type,
            size: file.size,
            path: publicPath,
            isActive: true,
            playCount: 0,
          },
        });

        uploadedVideos.push(videoRecord);
        console.log(`💾 Video saved to database: ${videoRecord.id}`);
        
      } catch (fileError) {
        console.error(`❌ Error processing ${file.name}:`, fileError);
        errors.push(`Failed to process ${file.name}: ${fileError instanceof Error ? fileError.message : String(fileError)}`);
      }
    }

    console.log(`🎉 Upload complete: ${uploadedVideos.length} successful, ${errors.length} errors`);

    return NextResponse.json({
      success: true,
      message: `${uploadedVideos.length} video(s) berhasil diupload`,
      videos: uploadedVideos,
      errors: errors.length > 0 ? errors : undefined,
    });

  } catch (error) {
    console.error('❌ Upload error:', error);
    return NextResponse.json({
      success: false,
      error: 'Gagal mengupload video: ' + (error instanceof Error ? error.message : 'Unknown error'),
    }, { status: 500 });
  }
}

// Handle preflight requests
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
