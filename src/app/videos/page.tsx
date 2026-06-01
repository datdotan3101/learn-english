"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Play, Clock, Video as VideoIcon, Loader2 } from "lucide-react";

interface Video {
  id: string;
  url: string;
  title: string;
  startTime: number | null;
  endTime: number | null;
  updatedAt: string;
}

export default function SavedVideosPage() {
  const router = useRouter();
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const res = await fetch('/api/videos');
        const data = await res.json();
        if (res.ok) {
          setVideos(data.videos);
        } else {
          setError(data.error);
        }
      } catch (err) {
        console.error(err);
        setError("Không thể tải danh sách video.");
      } finally {
        setLoading(false);
      }
    };
    fetchVideos();
  }, []);

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleResume = (video: Video) => {
    let url = `/study?url=${encodeURIComponent(video.url)}`;
    if (video.startTime !== null) url += `&start=${video.startTime}`;
    if (video.endTime !== null) url += `&end=${video.endTime}`;
    router.push(url);
  };

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white p-6 lg:p-12 font-sans relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-500/10 blur-[120px] pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        <button 
          onClick={() => router.push('/')}
          className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-5 h-5" />
          Về trang chủ
        </button>

        <div className="flex items-center gap-3 mb-10">
          <div className="p-3 bg-indigo-500/20 rounded-xl">
            <VideoIcon className="w-8 h-8 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-linear-to-r from-indigo-400 to-purple-400">
              Video Đã Lưu
            </h1>
            <p className="text-zinc-400 mt-1">Danh sách các video bạn đang thực hành</p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-4" />
            <p className="text-zinc-400">Đang tải danh sách...</p>
          </div>
        ) : error ? (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-xl text-center">
            {error}
          </div>
        ) : videos.length === 0 ? (
          <div className="text-center py-20 bg-white/5 rounded-2xl border border-white/10">
            <VideoIcon className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-zinc-300 mb-2">Chưa có video nào</h3>
            <p className="text-zinc-500 max-w-md mx-auto">
              Khi bạn đang học một video, hãy bấm nút "Lưu Video" góc trên cùng bên phải để lưu lại vào danh sách này nhé.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((video) => (
              <div 
                key={video.id}
                className="bg-[#141517] border border-white/10 rounded-2xl p-5 hover:border-indigo-500/50 transition-all group flex flex-col h-full"
              >
                <div className="flex-1">
                  <h3 className="font-medium text-lg leading-tight mb-3 line-clamp-2 text-zinc-100 group-hover:text-indigo-300 transition-colors">
                    {video.title}
                  </h3>
                  
                  <div className="flex items-center gap-4 text-sm text-zinc-500 mb-4">
                    {(video.startTime !== null || video.endTime !== null) && (
                      <div className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-md">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatTime(video.startTime)} - {formatTime(video.endTime)}</span>
                      </div>
                    )}
                  </div>
                </div>

                <button 
                  onClick={() => handleResume(video)}
                  className="w-full mt-4 flex items-center justify-center gap-2 py-2.5 bg-white/5 hover:bg-indigo-500/20 hover:text-indigo-400 text-zinc-300 rounded-xl transition-colors border border-white/5"
                >
                  <Play className="w-4 h-4" />
                  Tiếp tục học
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
