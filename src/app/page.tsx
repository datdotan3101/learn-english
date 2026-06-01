"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Video, ArrowRight, Play, BookOpen, Mic, Loader2, Clock, ChevronLeft } from "lucide-react";

export default function Home() {
  const [url, setUrl] = useState("");
  const router = useRouter();

  // Multi-step state
  const [step, setStep] = useState<1 | 2>(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Options State
  const [totalDuration, setTotalDuration] = useState(0);
  const [mode, setMode] = useState<'dictation' | 'shadowing'>('dictation');
  
  const [startMin, setStartMin] = useState<number | ''>(0);
  const [startSec, setStartSec] = useState<number | ''>(0);
  const [endMin, setEndMin] = useState<number | ''>(0);
  const [endSec, setEndSec] = useState<number | ''>(0);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể tải kịch bản (transcript) cho video này.");
      
      const transcript = data.transcript;
      if (!transcript || transcript.length === 0) throw new Error("Video này không có kịch bản (subtitles).");
      
      const lastSeg = transcript[transcript.length - 1];
      const duration = lastSeg.offset + (lastSeg.duration || 3);
      setTotalDuration(duration);
      
      // Default to entire video
      const endM = Math.floor(duration / 60);
      const endS = Math.floor(duration % 60);
      setStartMin(0);
      setStartSec(0);
      setEndMin(endM);
      setEndSec(endS);
      
      setStep(2);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStartLearning = () => {
    const sMin = Number(startMin) || 0;
    const sSec = Number(startSec) || 0;
    const eMin = Number(endMin) || 0;
    const eSec = Number(endSec) || 0;

    const startTime = sMin * 60 + sSec;
    const endTime = eMin * 60 + eSec;
    
    if (startTime >= endTime) {
      setError("Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc.");
      return;
    }
    
    router.push(`/study?url=${encodeURIComponent(url)}&mode=${mode}&start=${startTime}&end=${endTime}`);
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white selection:bg-indigo-500/30 overflow-x-hidden relative">
      {/* Background Effects */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-500/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-500/20 blur-[120px] pointer-events-none" />
      
      <div className="relative max-w-6xl mx-auto px-6 py-24 flex flex-col items-center justify-center min-h-screen text-center z-10">
        <div className="absolute top-6 right-6 z-50 flex gap-4">
          <button 
            onClick={() => router.push('/videos')}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors text-zinc-300 hover:text-white"
          >
            <Video className="w-4 h-4 text-pink-400" />
            Video đã lưu
          </button>
          <button 
            onClick={() => router.push('/vocabulary')}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors text-zinc-300 hover:text-white"
          >
            <BookOpen className="w-4 h-4 text-indigo-400" />
            Sổ tay từ vựng
          </button>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 mb-8 backdrop-blur-md mt-8 md:mt-0">
          <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
          <span className="text-sm font-medium text-zinc-300">100% Free Forever</span>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 bg-linear-to-br from-white to-zinc-400 bg-clip-text text-transparent">
          Master English with <br className="hidden md:block" />
          <span className="text-indigo-400 drop-shadow-[0_0_30px_rgba(99,102,241,0.3)]">Shadowing & Dictation</span>
        </h1>
        
        <p className="text-lg md:text-xl text-zinc-400 max-w-2xl mb-12 leading-relaxed">
          Paste any YouTube video with subtitles and transform it into an interactive language lesson. Practice listening, typing, and speaking—all in one place.
        </p>

        {step === 1 ? (
          <form onSubmit={handleAnalyze} className="w-full max-w-2xl relative group mb-8">
            <div className="absolute -inset-1 bg-linear-to-r from-indigo-500 to-purple-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <div className="relative flex flex-col sm:flex-row items-center bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-2 transition-all shadow-2xl">
              <div className="flex-1 flex items-center w-full">
                <Video className="w-6 h-6 text-zinc-400 ml-4 hidden sm:block" />
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Paste YouTube link here... (e.g. https://youtube.com/watch?v=...)"
                  className="w-full bg-transparent border-none outline-none text-white px-4 py-3 placeholder:text-zinc-600 text-lg"
                />
              </div>
              <button
                type="submit"
                disabled={isAnalyzing}
                className="w-full sm:w-auto bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white px-8 py-4 sm:py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-all transform active:scale-95 mt-2 sm:mt-0"
              >
                {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : "Phân tích Video"} 
                {!isAnalyzing && <ArrowRight className="w-5 h-5" />}
              </button>
            </div>
            {error && <p className="text-red-400 mt-4 text-sm bg-red-500/10 py-2 px-4 rounded-lg border border-red-500/20 inline-block">{error}</p>}
          </form>
        ) : (
          <div className="w-full max-w-2xl bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 mb-8 shadow-2xl text-left animate-in fade-in slide-in-from-bottom-4">
            <button onClick={() => setStep(1)} className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors mb-6 text-sm">
              <ChevronLeft className="w-4 h-4" /> Quay lại
            </button>
            
            <h2 className="text-2xl font-bold mb-6">Tùy chỉnh Luyện tập</h2>
            
            <div className="space-y-8">
              {/* Mode Selection */}
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-3">1. Chọn chế độ học</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div 
                    onClick={() => setMode('dictation')}
                    className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${mode === 'dictation' ? 'border-indigo-500 bg-indigo-500/10' : 'border-white/10 bg-white/5 hover:border-white/20'}`}
                  >
                    <BookOpen className={`w-6 h-6 mb-2 ${mode === 'dictation' ? 'text-indigo-400' : 'text-zinc-500'}`} />
                    <h3 className={`font-semibold ${mode === 'dictation' ? 'text-white' : 'text-zinc-300'}`}>Dictation</h3>
                    <p className="text-sm text-zinc-500 mt-1">Nghe và chép chính tả từng câu.</p>
                  </div>
                  <div 
                    onClick={() => setMode('shadowing')}
                    className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${mode === 'shadowing' ? 'border-purple-500 bg-purple-500/10' : 'border-white/10 bg-white/5 hover:border-white/20'}`}
                  >
                    <Mic className={`w-6 h-6 mb-2 ${mode === 'shadowing' ? 'text-purple-400' : 'text-zinc-500'}`} />
                    <h3 className={`font-semibold ${mode === 'shadowing' ? 'text-white' : 'text-zinc-300'}`}>Shadowing</h3>
                    <p className="text-sm text-zinc-500 mt-1">Đọc nhại theo kịch bản và video.</p>
                  </div>
                </div>
              </div>

              {/* Time Selection */}
              <div>
                <div className="flex justify-between items-end mb-3">
                  <label className="block text-sm font-medium text-zinc-400">2. Chọn khoảng thời gian</label>
                  <span className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded-md">Tổng thời lượng: {formatDuration(totalDuration)}</span>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/5 p-4 rounded-xl border border-white/10 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 w-12 text-sm">Bắt đầu:</span>
                    <input type="number" min="0" value={startMin} onChange={e => setStartMin(e.target.value ? Number(e.target.value) : '')} className="w-16 bg-black/50 border border-white/10 rounded-lg p-2 text-center focus:outline-none focus:border-indigo-500" placeholder="Phút" />
                    <span className="text-zinc-500">:</span>
                    <input type="number" min="0" max="59" value={startSec} onChange={e => setStartSec(e.target.value ? Number(e.target.value) : '')} className="w-16 bg-black/50 border border-white/10 rounded-lg p-2 text-center focus:outline-none focus:border-indigo-500" placeholder="Giây" />
                  </div>
                  
                  <ArrowRight className="w-4 h-4 text-zinc-600 hidden sm:block" />
                  
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 w-12 text-sm">Kết thúc:</span>
                    <input type="number" min="0" value={endMin} onChange={e => setEndMin(e.target.value ? Number(e.target.value) : '')} className="w-16 bg-black/50 border border-white/10 rounded-lg p-2 text-center focus:outline-none focus:border-indigo-500" placeholder="Phút" />
                    <span className="text-zinc-500">:</span>
                    <input type="number" min="0" max="59" value={endSec} onChange={e => setEndSec(e.target.value ? Number(e.target.value) : '')} className="w-16 bg-black/50 border border-white/10 rounded-lg p-2 text-center focus:outline-none focus:border-indigo-500" placeholder="Giây" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="text-xs text-zinc-500 self-center mr-1">Gợi ý nhanh:</span>
                  {[2, 3, 5, 10].map(mins => (
                    <button
                      key={mins}
                      onClick={() => {
                        const totalMins = Math.floor(totalDuration / 60);
                        const endM = Math.min(mins, totalMins);
                        const endS = endM === totalMins ? Math.floor(totalDuration % 60) : 0;
                        setStartMin(0); setStartSec(0); setEndMin(endM); setEndSec(endS);
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:bg-indigo-500 hover:text-white hover:border-indigo-500 transition-colors"
                    >
                      {mins} phút đầu
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setStartMin(0); setStartSec(0); 
                      setEndMin(Math.floor(totalDuration / 60)); 
                      setEndSec(Math.floor(totalDuration % 60));
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:bg-indigo-500 hover:text-white hover:border-indigo-500 transition-colors"
                  >
                    Toàn bộ video
                  </button>
                </div>
                
                {error && <p className="text-red-400 mt-2 text-sm">{error}</p>}
              </div>
            </div>

            <button
              onClick={handleStartLearning}
              className="w-full mt-8 bg-indigo-500 hover:bg-indigo-600 text-white px-8 py-4 rounded-xl font-medium flex items-center justify-center gap-2 transition-all transform active:scale-[0.98] shadow-lg shadow-indigo-500/25"
            >
              Bắt đầu học ngay <Play className="w-5 h-5 fill-current" />
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
            {[
              {
                icon: <BookOpen className="w-6 h-6 text-indigo-400" />,
                title: "Smart Dictation",
                desc: "Type what you hear. We grade your spelling flexibly, ignoring punctuation and casing.",
              },
              {
                icon: <Mic className="w-6 h-6 text-purple-400" />,
                title: "Active Shadowing",
                desc: "Loop short segments and speak along to perfect your pronunciation and intonation.",
              },
              {
                icon: <Clock className="w-6 h-6 text-pink-400" />,
                title: "Custom Intervals",
                desc: "Select specific start and end timestamps to focus on the exact part you want to learn.",
              },
            ].map((feature, i) => (
              <div key={i} className="p-8 rounded-3xl bg-white/2 border border-white/5 backdrop-blur-sm text-left hover:bg-white/4 transition-colors group">
                <div className="bg-white/5 border border-white/10 w-14 h-14 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold mb-3 text-zinc-100">{feature.title}</h3>
                <p className="text-zinc-400 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
