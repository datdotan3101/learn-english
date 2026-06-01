import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { url, title, startTime, endTime } = await request.json();

    if (!url || !title) {
      return NextResponse.json(
        { error: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      );
    }

    const existingVideo = await prisma.video.findFirst({
      where: { url }
    });

    let video;
    if (existingVideo) {
      video = await prisma.video.update({
        where: { id: existingVideo.id },
        data: { title, startTime, endTime }
      });
    } else {
      video = await prisma.video.create({
        data: { url, title, startTime, endTime }
      });
    }

    return NextResponse.json({ success: true, video });
  } catch (error) {
    console.error('Error saving video:', error);
    return NextResponse.json(
      { error: 'Lỗi khi lưu video' },
      { status: 500 }
    );
  }
}
