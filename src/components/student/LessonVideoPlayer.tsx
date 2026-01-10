import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  Play, 
  Pause, 
  CheckCircle2, 
  Clock, 
  ChevronLeft, 
  ChevronRight,
  Volume2,
  VolumeX,
  Maximize
} from "lucide-react";

interface Lesson {
  id: string;
  title: string;
  content: string | null;
  video_url: string | null;
  duration_minutes: number;
}

interface LessonVideoPlayerProps {
  lesson: Lesson;
  onComplete: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  hasNext?: boolean;
  hasPrevious?: boolean;
}

const LessonVideoPlayer = ({
  lesson,
  onComplete,
  onNext,
  onPrevious,
  hasNext = false,
  hasPrevious = false,
}: LessonVideoPlayerProps) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const saveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Fetch existing progress
    const fetchProgress = async () => {
      if (!profile?.id) return;
      
      const { data } = await supabase
        .from("student_progress")
        .select("progress_percentage, completed, time_spent_minutes")
        .eq("student_id", profile.id)
        .eq("lesson_id", lesson.id)
        .single();
      
      if (data) {
        setProgress(data.progress_percentage || 0);
        setIsCompleted(data.completed || false);
        if (videoRef.current && data.progress_percentage) {
          const savedTime = (data.progress_percentage / 100) * videoRef.current.duration;
          if (!isNaN(savedTime)) {
            videoRef.current.currentTime = savedTime;
          }
        }
      }
    };

    fetchProgress();
  }, [lesson.id, profile?.id]);

  useEffect(() => {
    // Auto-save progress every 10 seconds while playing
    if (isPlaying) {
      saveIntervalRef.current = setInterval(() => {
        saveProgress();
      }, 10000);
    } else if (saveIntervalRef.current) {
      clearInterval(saveIntervalRef.current);
    }

    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
    };
  }, [isPlaying]);

  const saveProgress = async () => {
    if (!profile?.id || !videoRef.current) return;

    const currentProgress = (currentTime / duration) * 100;
    const timeSpent = Math.floor(currentTime / 60);
    const shouldMarkComplete = currentProgress >= 90;

    try {
      await supabase
        .from("student_progress")
        .upsert({
          student_id: profile.id,
          lesson_id: lesson.id,
          progress_percentage: Math.round(currentProgress),
          time_spent_minutes: timeSpent,
          completed: shouldMarkComplete || isCompleted,
          completed_at: shouldMarkComplete && !isCompleted ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: "student_id,lesson_id",
        });

      if (shouldMarkComplete && !isCompleted) {
        setIsCompleted(true);
        toast({ 
          title: "Lesson Completed! 🎉", 
          description: "Great job! Your progress has been saved." 
        });
        onComplete();
      }
    } catch (error) {
      console.error("Error saving progress:", error);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleMarkComplete = async () => {
    if (!profile?.id) return;
    
    try {
      await supabase
        .from("student_progress")
        .upsert({
          student_id: profile.id,
          lesson_id: lesson.id,
          progress_percentage: 100,
          completed: true,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, {
          onConflict: "student_id,lesson_id",
        });

      setIsCompleted(true);
      setProgress(100);
      toast({ title: "Lesson marked as complete!" });
      onComplete();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              {isCompleted && <CheckCircle2 className="w-5 h-5 text-green-500" />}
              {lesson.title}
            </CardTitle>
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
              <Clock className="w-4 h-4" />
              {lesson.duration_minutes} minutes
            </p>
          </div>
          {isCompleted ? (
            <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
              Completed
            </Badge>
          ) : (
            <Badge variant="secondary">{Math.round(progress)}% watched</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Video Player */}
        {lesson.video_url ? (
          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            <video
              ref={videoRef}
              src={lesson.video_url}
              className="w-full h-full"
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => {
                setIsPlaying(false);
                saveProgress();
              }}
            />
            
            {/* Video Controls Overlay */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
              <Progress value={progress} className="h-1 mb-3" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="text-white hover:bg-white/20"
                    onClick={togglePlay}
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="text-white hover:bg-white/20"
                    onClick={toggleMute}
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </Button>
                  <span className="text-white text-sm">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="text-white hover:bg-white/20"
                  onClick={handleFullscreen}
                >
                  <Maximize className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-muted rounded-lg p-8 text-center">
            <Play className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No video available for this lesson</p>
          </div>
        )}

        {/* Lesson Content */}
        {lesson.content && (
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div dangerouslySetInnerHTML={{ __html: lesson.content }} />
          </div>
        )}

        {/* Navigation & Actions */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="flex gap-2">
            {hasPrevious && (
              <Button variant="outline" onClick={onPrevious}>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
            )}
          </div>
          
          <div className="flex gap-2">
            {!isCompleted && (
              <Button variant="outline" onClick={handleMarkComplete}>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Mark as Complete
              </Button>
            )}
            {hasNext && (
              <Button onClick={onNext}>
                Next Lesson
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default LessonVideoPlayer;
