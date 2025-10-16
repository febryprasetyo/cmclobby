import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    console.log('⚙️ Fetching settings...');
    
    let settings = await prisma.playlistSettings.findFirst();
    
    if (!settings) {
      console.log('📝 Creating default settings');
      settings = await prisma.playlistSettings.create({
        data: {
          autoplay: true,
          loop: true,
          muted: true,
          volume: 0.0,
          shuffle: false,
        },
      });
    }

    console.log('✅ Settings fetched:', settings);

    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error('❌ Get settings error:', error);
    return NextResponse.json({
      success: false,
      error: 'Gagal mengambil pengaturan',
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    console.log('💾 Saving settings:', data);
    
    let settings = await prisma.playlistSettings.findFirst();
    
    if (settings) {
      settings = await prisma.playlistSettings.update({
        where: { id: settings.id },
        data: {
          autoplay: data.autoplay ?? settings.autoplay,
          loop: data.loop ?? settings.loop,
          muted: data.muted ?? settings.muted,
          volume: data.volume ?? settings.volume,
          shuffle: data.shuffle ?? settings.shuffle,
        },
      });
    } else {
      settings = await prisma.playlistSettings.create({
        data: {
          autoplay: data.autoplay ?? true,
          loop: data.loop ?? true,
          muted: data.muted ?? true,
          volume: data.volume ?? 0.0,
          shuffle: data.shuffle ?? false,
        },
      });
    }

    console.log('✅ Settings saved:', settings);

    return NextResponse.json({
      success: true,
      message: 'Pengaturan berhasil disimpan',
      data: settings,
    });
  } catch (error) {
    console.error('❌ Save settings error:', error);
    return NextResponse.json({
      success: false,
      error: 'Gagal menyimpan pengaturan',
    }, { status: 500 });
  }
}
