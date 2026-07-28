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

  useEffect(() => {
    const handleAudioPlay = (e: CustomEvent) => {
      if (e.detail !== src && isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener('audioPlay', handleAudioPlay as EventListener);
    return () => window.removeEventListener('audioPlay', handleAudioPlay as EventListener);
  }, [src, isPlaying]);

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
      window.dispatchEvent(new CustomEvent('audioPlay', { detail: src }));
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.error("Error playing audio:", err);
        setIsPlaying(false);
      });
    }
  };

  const handleDownload = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName || 'audio.webm';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Failed to download', err);
      window.open(src, '_blank');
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
    <div className="flex items-center gap-3 bg-primary text-primary-foreground p-2 rounded-xl w-64 max-w-full">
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
        variant="ghost" 
        size="icon" 
        onClick={togglePlayPause}
        className="w-10 h-10 rounded-full shrink-0 bg-primary-foreground text-primary hover:bg-primary-foreground/90 hover:text-primary transition-colors"
      >
        {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
      </Button>

      <div className="flex flex-col flex-1 gap-1 min-w-0">
        <input 
          type="range" 
          min="0" 
          max="100" 
          value={progress || 0}
          onChange={handleSeek}
          className="w-full h-1.5 bg-primary-foreground/30 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-foreground [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary-foreground [&::-moz-range-thumb]:border-0"
        />
        <div className="flex justify-between items-center text-[10px] text-primary-foreground/80 font-medium">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {fileName && (
        <a 
          href={src} 
          onClick={handleDownload}
          className="p-2 rounded-full transition-colors shrink-0 text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/20 cursor-pointer"
          title="Baixar áudio"
        >
          <Download className="w-4 h-4" />
        </a>
      )}
    </div>
  );
}
