import { NextResponse } from 'next/server';
import { YoutubeTranscript } from 'youtube-transcript';

export async function POST(request: Request) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'Vui lòng cung cấp link YouTube.' }, { status: 400 });
    }

    // Fetch transcript using the youtube-transcript library
    const rawTranscript = await YoutubeTranscript.fetchTranscript(url);
    
    // Process the transcript to group into full sentences
    const sentences = [];
    let currentSentence = "";
    let currentOffset = 0;
    let currentEnd = 0;

    for (const t of rawTranscript) {
      if (!currentSentence) {
        currentOffset = t.offset;
      }

      let text = t.text.replace(/\n/g, ' ').trim();
      currentEnd = t.offset + t.duration;

      // Split text if it contains sentence boundaries (e.g. "...time. In...")
      const parts = text.split(/(?<=[.!?])\s+(?=[A-Z])/);

      if (parts.length === 1) {
        currentSentence += (currentSentence ? " " : "") + text;
        if (/[.!?]$/.test(text) || currentSentence.split(' ').length > 20) {
          sentences.push({
            text: currentSentence,
            offset: currentOffset / 1000,
            duration: (currentEnd - currentOffset) / 1000
          });
          currentSentence = "";
        }
      } else {
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          currentSentence += (currentSentence ? " " : "") + part;

          if (i < parts.length - 1 || /[.!?]$/.test(part) || currentSentence.split(' ').length > 20) {
            let approxEnd = currentEnd;
            if (i < parts.length - 1) {
              approxEnd = t.offset + (t.duration * (part.length / text.length));
            }
            sentences.push({
              text: currentSentence,
              offset: currentOffset / 1000,
              duration: (approxEnd - currentOffset) / 1000
            });
            currentSentence = "";
            currentOffset = approxEnd;
          }
        }
      }
    }

    if (currentSentence) {
      sentences.push({
        text: currentSentence,
        offset: currentOffset / 1000,
        duration: (currentEnd - currentOffset) / 1000
      });
    }

    return NextResponse.json({ transcript: sentences });
  } catch (error: any) {
    console.error('Error fetching transcript:', error);
    return NextResponse.json(
      { error: 'Không thể lấy phụ đề của video này. Vui lòng đảm bảo video có phụ đề (CC).' },
      { status: 500 }
    );
  }
}
