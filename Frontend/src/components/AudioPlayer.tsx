import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AudioPlayerProps {
  src: string;
  fileName?: string;
  key?: React.Key;
}

export function AudioPlayer({ src, fileName = "audio" }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    
    if (audio.duration === Infinity) {
      // Hack to fix Chrome webm infinity duration bug
      audio.currentTime = 1e101;
      const getDuration = () => {
        audio.currentTime = 0;
        audio.removeEventListener('timeupdate', getDuration);
        setDuration(audio.duration);
      };
      audio.addEventListener('timeupdate', getDuration);
    } else {
      setDuration(audio.duration || 0);
    }
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    
    setCurrentTime(audio.currentTime);
    const d = duration > 0 ? duration : (audio.duration === Infinity ? 0 : audio.duration);
    if (d > 0) {
      setProgress((audio.currentTime / d) * 100);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  const togglePlayPause = () => {
    if (!audioRef.current) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.error("Error playing audio:", err);
        setIsPlaying(false);
      });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;

    const d = duration > 0 ? duration : (audio.duration === Infinity ? 0 : audio.duration);
    if (d > 0) {
      const seekTime = (Number(e.target.value) / 100) * d;
      audio.currentTime = seekTime;
      setProgress(Number(e.target.value));
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time) || !isFinite(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-3 bg-card border border-border p-2 rounded-xl w-64 max-w-full shadow-sm">
      <audio 
        ref={audioRef} 
        src={src} 
        preload="metadata"
        crossOrigin="anonymous"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={(e) => console.error("Audio element error", e)}
      />
      
      <Button 
        variant="secondary" 
        size="icon" 
        className="w-10 h-10 shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary/90" 
        onClick={togglePlayPause}
      >
        {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
      </Button>

      <div className="flex flex-col flex-1 gap-1">
        <input
          type="range"
          min="0"
          max="100"
          value={progress || 0}
          onChange={handleSeek}
          className="w-full h-1.5 bg-border rounded-lg appearance-none cursor-pointer accent-primary"
        />
        <div className="flex justify-between items-center text-[10px] text-muted-foreground font-medium">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <a href={src} download={fileName} target="_blank" rel="noopener noreferrer" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors shrink-0">
        <Download className="w-4 h-4" />
      </a>
    </div>
  );
}
