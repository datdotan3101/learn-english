import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { texts, targetLang } = await request.json();
    if (!texts || !targetLang) return NextResponse.json({ translations: [] });

    const MAX_CHARS = 4000;
    let currentChunk: string[] = [];
    let currentLength = 0;
    const chunks: string[][] = [];
    
    for (const text of texts) {
      if (currentLength + text.length > MAX_CHARS) {
        chunks.push(currentChunk);
        currentChunk = [];
        currentLength = 0;
      }
      currentChunk.push(text);
      currentLength += text.length + 1; // +1 for newline
    }
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }

    let allTranslatedLines: string[] = [];
    for (const chunk of chunks) {
      const q = chunk.join('\n');
      const urlTranslate = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t`;
      const resTranslate = await fetch(urlTranslate, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `q=${encodeURIComponent(q)}`
      });
      const data = await resTranslate.json();
      
      const fullTranslatedText = data[0].map((item: any) => item[0]).join('');
      const translatedLines = fullTranslatedText.split('\n');
      allTranslatedLines = allTranslatedLines.concat(translatedLines);
    }

    return NextResponse.json({ translations: allTranslatedLines.map(t => t.trim()) });
  } catch (error: any) {
    console.error("Translation API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
