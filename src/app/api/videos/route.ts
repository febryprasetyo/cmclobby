import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const videos = await prisma.video.findMany({
      where: { isActive: true },
      orderBy: { uploadedAt: 'desc' },
    });

    // Add WebOS compatible headers
    const response = NextResponse.json({
      success: true,
      data: videos,
    });

    // WebOS compatibility headers
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    response.headers.set('X-Content-Type-Options', 'nosniff');

    return response;
  } catch (error) {
    console.error('❌ Fetch videos error:', error);
    return NextResponse.json({
      success: false,
      error: 'Gagal mengambil daftar video',
    }, { status: 500 });
  }
}
