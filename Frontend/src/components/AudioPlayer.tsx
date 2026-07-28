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
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const setAudioData = () => {
      if (audio.duration === Infinity) {
        // Known bug in Chrome for MediaRecorder webm: duration is Infinity
        // A common workaround is to set currentTime to a huge number, let it seek, then back to 0.
        // But for UI, if duration is Infinity, we might not know it until we play it.
        // Let's at least avoid NaN.
      }
      setDuration(audio.duration === Infinity ? 0 : audio.duration);
    };

    const setAudioTime = () => {
      setCurrentTime(audio.currentTime);
      const d = audio.duration === Infinity ? (audio.buffered.length > 0 ? audio.buffered.end(0) : 0) : audio.duration;
      if (d > 0) {
        setProgress((audio.currentTime / d) * 100);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    // Use multiple events to ensure we catch metadata
    audio.addEventListener('loadedmetadata', setAudioData);
    audio.addEventListener('durationchange', setAudioData);
    audio.addEventListener('canplay', setAudioData);
    audio.addEventListener('timeupdate', setAudioTime);
    audio.addEventListener('ended', handleEnded);

    // Initial check in case it's already loaded
    if (audio.readyState >= 1) {
      setAudioData();
    }

    return () => {
      audio.removeEventListener('loadedmetadata', setAudioData);
      audio.removeEventListener('durationchange', setAudioData);
      audio.removeEventListener('canplay', setAudioData);
      audio.removeEventListener('timeupdate', setAudioTime);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;

    const d = duration === Infinity ? (audio.buffered.length > 0 ? audio.buffered.end(0) : 1) : duration;
    const seekTime = (Number(e.target.value) / 100) * d;
    audio.currentTime = seekTime;
    setProgress(Number(e.target.value));
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-3 bg-card border border-border p-2 rounded-xl w-64 max-w-full shadow-sm">
      <audio ref={audioRef} src={src} preload="metadata" />
      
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
