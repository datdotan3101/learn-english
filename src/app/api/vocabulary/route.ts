import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const words = await prisma.vocabulary.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(words);
  } catch (error) {
    console.error('Error fetching vocabulary:', error);
    return NextResponse.json({ error: 'Failed to fetch vocabulary' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { word, meaning, example } = await request.json();

    if (!word) {
      return NextResponse.json({ error: 'Word is required' }, { status: 400 });
    }

    const newWord = await prisma.vocabulary.create({
      data: {
        word,
        meaning,
        example,
      },
    });

    return NextResponse.json(newWord);
  } catch (error) {
    console.error('Error saving vocabulary:', error);
    return NextResponse.json({ error: 'Failed to save vocabulary' }, { status: 500 });
  }
}
