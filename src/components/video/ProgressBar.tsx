import { formatTime } from '@/lib/utils';

interface ProgressBarProps {
  currentTime: number;
  duration: number;
  buffered: number;
  title?: string;
  showInDevelopment?: boolean;
}

export const ProgressBar = ({
  currentTime,
  duration,
  buffered,
  title,
  showInDevelopment = true,
}: ProgressBarProps) => {
  if (showInDevelopment && process.env.NODE_ENV !== 'development') {
    return null;
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-60 text-white p-4">
      <div className="flex justify-between items-center mb-2 text-sm">
        <span className="font-mono">{formatTime(currentTime)}</span>
        <span className="text-center flex-1 mx-4">
          {title || 'No Video'}
        </span>
        <span className="font-mono">{formatTime(duration)}</span>
      </div>
      
      <div className="relative h-2 bg-gray-600 rounded-full overflow-hidden">
        {/* Buffered Progress */}
        <div 
          className="absolute top-0 left-0 h-full bg-gray-400 rounded-full transition-all duration-300"
          style={{ width: `${buffered}%` }}
        />
        
        {/* Current Progress */}
        <div 
          className="absolute top-0 left-0 h-full bg-red-500 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
        
        {/* Progress Handle */}
        <div 
          className="absolute top-1/2 transform -translate-y-1/2 w-4 h-4 bg-red-500 rounded-full shadow-lg transition-all duration-300"
          style={{ left: `calc(${progress}% - 8px)` }}
        />
      </div>
    </div>
  );
};
