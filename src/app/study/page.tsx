"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import YouTube, { YouTubeEvent, YouTubePlayer } from "react-youtube";
import { ArrowLeft, ArrowRight, Loader2, Play, Pause, CheckCircle, XCircle, ChevronLeft, ChevronRight, BookOpen, Mic, Settings, Languages, BookmarkPlus, Heart, Square, Headphones, AlertCircle } from "lucide-react";

interface TranscriptSegment {
  text: string;
  translation?: string;
  duration: number;
  offset: number;
}

function StudyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlParam = searchParams.get("url");
  const urlMode = searchParams.get("mode") as 'dictation' | 'shadowing' | null;
  const urlStart = Number(searchParams.get("start")) || 0;
  const urlEnd = Number(searchParams.get("end")) || 999999;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState<string>("Learn English Video");
  
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  
  // App State
  const [mode] = useState<'dictation' | 'shadowing'>(urlMode || 'dictation');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState("");
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [isAutoPause, setIsAutoPause] = useState(urlMode !== 'shadowing');
  const [activeTab, setActiveTab] = useState<'workspace' | 'transcript'>('workspace');
  const [targetLang, setTargetLang] = useState('');

  // Vocab State
  const [isVocabModalOpen, setIsVocabModalOpen] = useState(false);
  const [vocabWord, setVocabWord] = useState("");
  const [vocabMeaning, setVocabMeaning] = useState("");
  const [vocabExample, setVocabExample] = useState("");
  const [savingVocab, setSavingVocab] = useState(false);

  // Recording State
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingIndex, setRecordingIndex] = useState<number | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<number, string>>({});
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Video Saving State
  const [isSavingVideo, setIsSavingVideo] = useState(false);
  const [videoSaved, setVideoSaved] = useState(false);

  useEffect(() => {
    if (!urlParam) {
      router.push("/");
      return;
    }

    try {
      const urlObj = new URL(urlParam);
      let vId = urlObj.searchParams.get("v");
      if (!vId && urlObj.hostname === "youtu.be") {
        vId = urlObj.pathname.slice(1);
      }
      if (!vId) throw new Error("Invalid YouTube URL");
      setVideoId(vId);
    } catch (err) {
      setError("Link YouTube không hợp lệ.");
      setLoading(false);
      return;
    }

    const fetchTranscript = async () => {
      try {
        const res = await fetch("/api/youtube", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: urlParam }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch transcript");
        
        let filtered = data.transcript;
        if (urlStart > 0 || urlEnd < 999999) {
          filtered = filtered.filter((seg: TranscriptSegment) => {
             const segEnd = seg.offset + (seg.duration || 3);
             return segEnd > urlStart && seg.offset < urlEnd;
          });
        }
        
        if (filtered.length === 0) {
           throw new Error("Không tìm thấy kịch bản trong khoảng thời gian này.");
        }
        
        setTranscript(filtered);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchTranscript();
  }, [urlParam, router]);

  // Playback sync and auto-pause logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (player && transcript.length > 0) {
      interval = setInterval(async () => {
        const currentTime = await player.getCurrentTime();
        
        if (isAutoPause && transcript[currentIndex]) {
          const seg = transcript[currentIndex];
          const nextSeg = transcript[currentIndex + 1];
          let endTime = seg.offset + (seg.duration || 3);
          
          if (nextSeg) {
            // Tăng khoảng cách cắt sớm lên 0.4s để tránh triệt để việc lẹm âm thanh
            const maxEndTime = Math.max(seg.offset + 0.5, nextSeg.offset - 0.4);
            endTime = Math.min(endTime, maxEndTime);
          }
          
          if (currentTime >= endTime && player.getPlayerState() === 1) {
            player.pauseVideo();
          }
        } else if (!isAutoPause) {
          const activeIndex = transcript.findIndex((seg, idx) => {
            const nextSeg = transcript[idx + 1];
            const segEndTime = nextSeg ? nextSeg.offset : seg.offset + (seg.duration || 3);
            return currentTime >= seg.offset && currentTime < segEndTime;
          });
          
          if (activeIndex !== -1 && activeIndex !== currentIndex) {
            setCurrentIndex(activeIndex);
          }
        }
      }, 50);
    }
    return () => clearInterval(interval);
  }, [player, currentIndex, transcript, isAutoPause]);

  // Handle dynamic translation
  useEffect(() => {
    if (transcript.length === 0) return;

    const translateTranscript = async () => {
      if (!targetLang) {
        setTranscript(prev => prev.map(seg => ({ ...seg, translation: undefined })));
        return;
      }
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            texts: transcript.map(t => t.text),
            targetLang
          })
        });
        const data = await res.json();
        if (data.translations && data.translations.length > 0) {
          setTranscript(prev => prev.map((seg, i) => ({
            ...seg,
            translation: data.translations[i] || ""
          })));
        }
      } catch (err) {
        console.error("Failed to fetch translation", err);
      }
    };
    
    translateTranscript();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetLang]);

  const handleReplay = () => {
    if (player && transcript[currentIndex]) {
      player.seekTo(getSeekTime(currentIndex), true);
      player.playVideo();
    }
  };

  // Global keydown for Spacebar to Play/Pause, and Ctrl+R for Replay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+R for replay works everywhere (even inside inputs)
      if (e.ctrlKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleReplay();
        return;
      }
      
      // Ctrl+Space or Alt+Space for play/pause works everywhere (even inside inputs)
      if ((e.ctrlKey || e.altKey) && e.code === 'Space') {
        e.preventDefault();
        if (player) {
          const state = player.getPlayerState();
          if (state === 1) player.pauseVideo();
          else player.playVideo();
        }
        return;
      }

      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      if (e.code === 'Space') {
        e.preventDefault();
        if (player) {
          const state = player.getPlayerState();
          if (state === 1) player.pauseVideo();
          else player.playVideo();
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [player, currentIndex, transcript]);

  const onPlayerReady = (event: YouTubeEvent) => {
    setPlayer(event.target);
    if (transcript.length > 0) {
      event.target.seekTo(transcript[0].offset, true);
      event.target.pauseVideo();
    }
    // Fetch title
    const title = event.target.getVideoData()?.title;
    if (title) setVideoTitle(title);
  };

  const getSeekTime = (index: number) => {
    const offset = transcript[index].offset;
    if (index === 0) return offset;
    // Start slightly before the official offset to ensure we don't miss the first word
    return Math.max(0, offset - 0.2);
  };

  const checkAnswer = () => {
    if (!transcript[currentIndex]) return;
    const actual = transcript[currentIndex].text;
    
    const normalize = (s: string) => s.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();
    const normalizedInput = normalize(userInput);
    const normalizedActual = normalize(actual);
    
    if (normalizedInput === normalizedActual || normalizedInput.startsWith(normalizedActual + " ")) {
      setFeedback('correct');
    } else {
      setFeedback('incorrect');
    }
  };

  const handleNext = () => {
    if (currentIndex < transcript.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserInput("");
      setFeedback('idle');
      if (player) {
        player.seekTo(getSeekTime(currentIndex + 1), true);
        player.playVideo();
      }
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setUserInput("");
      setFeedback('idle');
      if (player) {
        player.seekTo(getSeekTime(currentIndex - 1), true);
        player.playVideo();
      }
    }
  };

  const openVocabModal = (segmentText: string) => {
    setVocabWord("");
    setVocabMeaning("");
    setVocabExample(segmentText);
    setIsVocabModalOpen(true);
    if (player) player.pauseVideo();
  };

  const saveVocab = async () => {
    if (!vocabWord) return;
    setSavingVocab(true);
    try {
      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: vocabWord, meaning: vocabMeaning, example: vocabExample })
      });
      if (res.ok) {
        setIsVocabModalOpen(false);
      }
    } finally {
      setSavingVocab(false);
    }
  };

  const startRecording = async (index: number) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrls(prev => ({ ...prev, [index]: url }));
        chunksRef.current = [];
        stream.getTracks().forEach(track => track.stop());
      };

      chunksRef.current = [];
      recorder.start();
      setMediaRecorder(recorder);
      setRecordingIndex(index);
      
      if (player) player.pauseVideo();
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Không thể truy cập Microphone. Vui lòng kiểm tra quyền trên trình duyệt.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      setRecordingIndex(null);
      setMediaRecorder(null);
    }
  };

  const playRecording = (index: number) => {
    if (audioUrls[index]) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(audioUrls[index]);
      audioRef.current = audio;
      setPlayingIndex(index);
      
      audio.onended = () => setPlayingIndex(null);
      audio.play();
      if (player) player.pauseVideo();
    }
  };

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlayingIndex(null);
    }
  };

  const saveVideo = async () => {
    if (!urlParam || !videoTitle) return;
    setIsSavingVideo(true);
    try {
      const res = await fetch('/api/videos/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlParam,
          title: videoTitle,
          startTime: searchParams.get("start") ? parseInt(searchParams.get("start") as string) : null,
          endTime: searchParams.get("end") ? parseInt(searchParams.get("end") as string) : null
        })
      });
      if (res.ok) {
        setVideoSaved(true);
      } else {
        alert('Có lỗi xảy ra khi lưu video.');
      }
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra khi lưu video.');
    } finally {
      setIsSavingVideo(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-white bg-[#1f2125]">
        <Loader2 className="w-12 h-12 text-[#1a73e8] animate-spin mb-4" />
        <p className="text-zinc-400">Đang tải video và phụ đề...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-white px-6 text-center bg-[#1f2125]">
        <XCircle className="w-16 h-16 text-red-500 mb-6" />
        <h2 className="text-2xl font-bold mb-4">Rất tiếc! Đã có lỗi xảy ra</h2>
        <p className="text-zinc-400 mb-8 max-w-md">{error}</p>
        <button onClick={() => router.push("/")} className="px-6 py-3 bg-[#2b2d31] hover:bg-[#343b45] rounded-xl transition-colors flex items-center gap-2">
          <ArrowLeft className="w-5 h-5" /> Quay lại trang chủ
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1e2024] text-white p-4 md:p-8 font-sans">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push("/")} className="p-2 rounded-md hover:bg-white/5 text-zinc-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-3">
              <h1 className="text-2xl font-semibold text-zinc-100">{videoTitle}</h1>
            </div>
          </div>
          
          <button 
            onClick={saveVideo}
            disabled={isSavingVideo || videoSaved}
            className={`flex items-center gap-2 px-4 py-2 text-sm rounded-md transition-colors ${videoSaved ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-transparent hover:bg-[#2b2d31] text-zinc-300 border border-white/10'}`}
          >
            {isSavingVideo ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : videoSaved ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <BookmarkPlus className="w-4 h-4" />
            )}
            {videoSaved ? 'Đã lưu' : 'Lưu Video'}
          </button>
        </div>

        {/* Tabs Area */}
        <div className="flex items-end pl-4 relative z-10">
          <button 
            onClick={() => setActiveTab('workspace')} 
            className={`px-6 py-3 text-sm font-medium rounded-t-lg border-t border-l border-r transition-colors ${
              activeTab === 'workspace' 
                ? 'bg-[#2b2d31] border-white/10 text-zinc-300' 
                : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-400 hover:bg-white/5'
            }`}
          >
            {mode === 'dictation' ? 'Dictation' : 'Shadowing'}
          </button>
          {mode === 'dictation' && (
            <button 
              onClick={() => setActiveTab('transcript')} 
              className={`px-6 py-3 text-sm font-medium rounded-t-lg border-t border-l border-r transition-colors ${
                activeTab === 'transcript' 
                  ? 'bg-[#2b2d31] border-white/10 text-zinc-300' 
                  : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-400 hover:bg-white/5'
              }`}
            >
              Full transcript
            </button>
          )}
        </div>

        {/* Main Content Container */}
        <div className="bg-[#2b2d31] border border-white/10 rounded-b-xl rounded-tr-xl p-6 shadow-2xl relative -mt-px">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Video */}
            <div className="lg:col-span-7 flex flex-col space-y-4">
              <div className="w-full aspect-video bg-black rounded-lg overflow-hidden shadow-md">
                {videoId && (
                  <YouTube
                    videoId={videoId}
                    opts={{
                      width: '100%',
                      height: '100%',
                      playerVars: { autoplay: 0, modestbranding: 1, rel: 0 },
                    }}
                    onReady={onPlayerReady}
                    className="w-full h-full"
                  />
                )}
              </div>
              

            </div>

            {/* Right Column: Workspace */}
            <div className="lg:col-span-5 flex flex-col h-[600px]">
              {activeTab === 'workspace' && (
                <div className="flex flex-col h-full">
                  
                  {/* Controls Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-5">
                      <button onClick={handleReplay} className="w-12 h-10 border border-[#1a73e8] rounded flex items-center justify-center hover:bg-[#1a73e8]/10 transition-colors group">
                        <Play className="w-5 h-5 text-[#1a73e8] ml-0.5 group-hover:scale-110 transition-transform" />
                      </button>
                      
                      <div className="flex items-center gap-4 text-zinc-400 text-sm">
                        <button onClick={handlePrev} disabled={currentIndex === 0} className="hover:text-white disabled:opacity-30 transition-colors"><ArrowLeft className="w-4 h-4" /></button>
                        <span className="font-mono tracking-widest">{currentIndex + 1} / {transcript.length}</span>
                        <button onClick={handleNext} disabled={currentIndex === transcript.length - 1} className="hover:text-white disabled:opacity-30 transition-colors"><ArrowRight className="w-4 h-4" /></button>
                      </div>
                    </div>


                  </div>

                  {/* Textarea Area */}
                  {mode === 'dictation' ? (
                    <div className="flex flex-col flex-1">
                      <div className="relative mb-5 flex-1 min-h-[250px] flex flex-col">
                        <textarea
                          value={userInput}
                          onChange={(e) => {
                            setUserInput(e.target.value);
                            if (feedback !== 'idle') setFeedback('idle');
                          }}
                          placeholder="Type what you hear..."
                          className="w-full flex-1 bg-transparent border border-zinc-600/50 rounded-lg p-5 text-xl text-zinc-200 focus:outline-none focus:border-zinc-400 transition-colors resize-none leading-relaxed"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              if (feedback !== 'idle') {
                                handleNext();
                              } else {
                                checkAnswer();
                              }
                            }
                          }}
                        />
                        <div className="absolute bottom-4 right-4 p-2 bg-[#3f4147] rounded-full text-zinc-400 hover:text-white cursor-pointer transition-colors">
                          <Mic className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-3">
                        <button onClick={checkAnswer} className="px-6 py-2.5 bg-[#1a73e8] hover:bg-[#1557b0] text-white rounded-md font-medium text-sm transition-colors shadow-sm">
                          Check
                        </button>
                        <button onClick={handleNext} className="px-6 py-2.5 bg-transparent border border-zinc-600/50 hover:border-zinc-400 text-zinc-300 rounded-md font-medium text-sm transition-colors">
                          Skip
                        </button>
                      </div>

                      {/* Feedback message */}
                      {feedback !== 'idle' && (
                        <div className={`mt-6 p-4 rounded-md border ${feedback === 'correct' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                          <div className="flex items-center gap-2 font-medium">
                            {feedback === 'correct' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                            {feedback === 'correct' ? 'Correct! Good job.' : 'Incorrect. Try again or check the transcript.'}
                          </div>
                          {feedback === 'incorrect' && (
                            <div className="mt-3 p-3 bg-black/20 rounded border border-red-500/10 text-zinc-300">
                              <span className="text-zinc-500 text-xs uppercase tracking-wider font-semibold block mb-1">Transcript:</span>
                              {transcript[currentIndex]?.text}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4">
                      {transcript.map((segment, index) => {
                        const isActive = index === currentIndex;
                        return (
                          <div 
                            key={index} 
                            className={`p-5 rounded-md border cursor-pointer transition-colors group flex items-stretch ${isActive ? 'bg-[#1f2022] border-[#2b2d31]' : 'bg-transparent border-transparent hover:bg-white/5'}`}
                            onClick={() => {
                              setCurrentIndex(index);
                              setUserInput("");
                              setFeedback('idle');
                              if (player) {
                                player.seekTo(getSeekTime(index), true);
                              }
                            }}
                          >
                            <div className="flex-1 pr-6 flex flex-col justify-center">
                              <p className={`text-[18px] leading-relaxed mb-1 ${isActive ? 'text-white' : 'text-zinc-300'}`}>
                                {segment.text}
                              </p>
                              {segment.translation && (
                                <p className={`text-[15px] leading-relaxed mt-2 ${isActive ? 'text-blue-200' : 'text-zinc-500'}`}>
                                  {segment.translation}
                                </p>
                              )}
                            </div>
                            
                            <div className="w-12 flex flex-col items-center justify-start gap-4 border-l border-white/5 pl-4">
                              <button onClick={(e) => { e.stopPropagation(); openVocabModal(segment.text); }} className="text-zinc-500 hover:text-white transition-colors" title="Lưu từ vựng">
                                <Heart className="w-5 h-5" />
                              </button>
                              
                              {recordingIndex === index ? (
                                <button onClick={(e) => { e.stopPropagation(); stopRecording(); }} className="text-red-500 animate-pulse" title="Dừng ghi âm">
                                  <Square className="w-5 h-5 fill-current" />
                                </button>
                              ) : playingIndex === index ? (
                                <button onClick={(e) => { e.stopPropagation(); stopPlayback(); }} className="text-[#1a73e8]" title="Dừng nghe">
                                  <Square className="w-5 h-5 fill-current" />
                                </button>
                              ) : (
                                <div className="flex flex-col items-center gap-4">
                                  <button onClick={(e) => { e.stopPropagation(); startRecording(index); }} className={`hover:text-red-400 transition-colors ${audioUrls[index] ? 'text-zinc-500' : 'text-zinc-500'}`} title="Ghi âm">
                                    <Mic className="w-5 h-5" />
                                  </button>
                                  {audioUrls[index] && (
                                    <button onClick={(e) => { e.stopPropagation(); playRecording(index); }} className="text-[#1a73e8] hover:text-blue-400 transition-colors" title="Nghe lại">
                                      <Headphones className="w-5 h-5" />
                                    </button>
                                  )}
                                </div>
                              )}

                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'transcript' && (
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Languages className="w-4 h-4 text-zinc-400" />
                      <select 
                        value={targetLang}
                        onChange={(e) => setTargetLang(e.target.value)}
                        className="bg-transparent border border-white/10 rounded-md px-2 py-1.5 text-sm text-zinc-300 focus:outline-none focus:border-[#1a73e8] transition-colors"
                      >
                        <option value="" className="bg-[#2b2d31]">Không dịch</option>
                        <option value="vi" className="bg-[#2b2d31]">Tiếng Việt</option>
                        <option value="ko" className="bg-[#2b2d31]">Tiếng Hàn</option>
                        <option value="ja" className="bg-[#2b2d31]">Tiếng Nhật</option>
                        <option value="zh-CN" className="bg-[#2b2d31]">Tiếng Trung</option>
                        <option value="es" className="bg-[#2b2d31]">Tiếng Tây Ban Nha</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-2">
                  {transcript.map((segment, index) => {
                    const isActive = index === currentIndex;
                    return (
                      <div 
                        key={index} 
                        className={`p-4 rounded-md border cursor-pointer transition-colors group ${isActive ? 'bg-[#1a73e8]/10 border-[#1a73e8]/30' : 'bg-transparent border-transparent hover:bg-white/5'}`}
                        onClick={() => {
                          setCurrentIndex(index);
                          setUserInput("");
                          setFeedback('idle');
                          if (player) {
                            player.seekTo(getSeekTime(index), true);
                            player.playVideo();
                          }
                        }}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className={`text-xs font-mono px-2 py-1 rounded ${isActive ? 'bg-[#1a73e8]/20 text-blue-300' : 'bg-black/20 text-zinc-500'}`}>
                            {new Date(segment.offset * 1000).toISOString().substr(14, 5)}
                          </span>
                          <button onClick={(e) => { e.stopPropagation(); openVocabModal(segment.text); }} className="p-1.5 text-zinc-500 hover:text-[#1a73e8] opacity-0 group-hover:opacity-100 transition-all rounded hover:bg-[#1a73e8]/10" title="Lưu từ vựng">
                            <BookmarkPlus className="w-4 h-4" />
                          </button>
                        </div>
                        <p className={`text-[15px] leading-relaxed mb-1 ${isActive ? 'text-white' : 'text-zinc-300'}`}>
                          {segment.text}
                        </p>
                        {segment.translation && (
                          <p className={`text-sm leading-relaxed ${isActive ? 'text-blue-200' : 'text-zinc-500'}`}>
                            {segment.translation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Vocab Modal */}
      {isVocabModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#2b2d31] border border-white/10 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-semibold mb-5 text-white">Lưu từ vựng mới</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1.5">Từ vựng *</label>
                <input autoFocus value={vocabWord} onChange={e => setVocabWord(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md p-3 text-white focus:border-[#1a73e8] outline-none transition-colors" placeholder="VD: inevitable" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1.5">Ý nghĩa</label>
                <input value={vocabMeaning} onChange={e => setVocabMeaning(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md p-3 text-white focus:border-[#1a73e8] outline-none transition-colors" placeholder="VD: không thể tránh khỏi" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1.5">Câu ví dụ (từ video)</label>
                <textarea value={vocabExample} onChange={e => setVocabExample(e.target.value)} className="w-full h-24 bg-black/30 border border-white/10 rounded-md p-3 text-white focus:border-[#1a73e8] outline-none resize-none transition-colors" />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setIsVocabModalOpen(false)} className="px-5 py-2.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 transition-colors text-sm font-medium">Hủy</button>
              <button onClick={saveVocab} disabled={savingVocab || !vocabWord} className="px-5 py-2.5 bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 text-white rounded-md transition-colors flex items-center gap-2 text-sm font-medium">
                {savingVocab ? <Loader2 className="w-4 h-4 animate-spin" /> : "Lưu lại"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center text-white bg-[#1e2024]">
        <Loader2 className="w-10 h-10 text-[#1a73e8] animate-spin" />
      </div>
    }>
      <StudyContent />
    </Suspense>
  );
}
