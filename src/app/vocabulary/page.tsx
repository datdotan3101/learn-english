"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Book, Loader2, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface Vocabulary {
  id: string;
  word: string;
  meaning: string;
  example: string;
  createdAt: string;
}

export default function VocabularyPage() {
  const router = useRouter();
  const [words, setWords] = useState<Vocabulary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/vocabulary")
      .then(res => res.json())
      .then(data => {
        setWords(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const filteredWords = words.filter(w => 
    w.word.toLowerCase().includes(search.toLowerCase()) || 
    (w.meaning && w.meaning.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-12">
          <button onClick={() => router.push("/")} className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" /> Về trang chủ
          </button>
          <div className="flex items-center gap-3">
            <Book className="w-8 h-8 text-indigo-500" />
            <h1 className="text-3xl font-bold bg-linear-to-r from-white to-zinc-400 bg-clip-text text-transparent">Sổ Tay Từ Vựng</h1>
          </div>
        </div>

        <div className="mb-8 relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Tìm kiếm từ vựng hoặc ý nghĩa..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
          </div>
        ) : filteredWords.length === 0 ? (
          <div className="text-center py-20 bg-white/5 rounded-3xl border border-white/10 border-dashed">
            <Book className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-zinc-300 mb-2">Chưa có từ vựng nào</h3>
            <p className="text-zinc-500">Hãy thêm từ vựng mới trong lúc học video nhé!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredWords.map(item => (
              <div key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors group">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-2xl font-bold text-indigo-400">{item.word}</h3>
                  <button className="text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                {item.meaning && (
                  <p className="text-zinc-300 font-medium mb-4 text-lg">{item.meaning}</p>
                )}
                {item.example && (
                  <div className="bg-black/30 p-4 rounded-xl border border-white/5">
                    <p className="text-sm text-zinc-500 mb-1">Ví dụ:</p>
                    <p className="text-zinc-400 italic">"{item.example}"</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
