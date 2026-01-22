import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, BookOpen, TrendingUp, RefreshCw, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface CourseRecommendation {
  courseId: string;
  courseTitle: string;
  reason: string;
  priority: "high" | "medium" | "low";
  course: {
    id: string;
    title: string;
    description: string | null;
    duration_months: number;
    price: number;
    offer_price: number | null;
  } | null;
}

interface AICourseRecommendationsProps {
  studentId: string;
}

export function AICourseRecommendations({ studentId }: AICourseRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<CourseRecommendation[]>([]);
  const [learningPath, setLearningPath] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchRecommendations = async () => {
    if (!studentId) return;
    
    setIsLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.functions.invoke("ai-course-recommendations", {
        body: { studentId },
      });

      if (error) throw error;

      setRecommendations(data.recommendations || []);
      setLearningPath(data.learningPathSuggestion || "");
    } catch (err) {
      console.error("Failed to fetch recommendations:", err);
      setError("Failed to load recommendations");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [studentId]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300";
      case "medium":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300";
      case "low":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const formatPrice = (course: CourseRecommendation["course"]) => {
    if (!course) return "";
    const price = course.offer_price || course.price;
    if (price === 0) return "Free";
    return `₹${price.toLocaleString()}`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Course Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Course Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-4">{error}</p>
          <Button onClick={fetchRecommendations} variant="outline" className="w-full">
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Course Recommendations
            </CardTitle>
            <CardDescription>Personalized suggestions based on your progress</CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={fetchRecommendations}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {learningPath && (
          <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
            <div className="flex items-start gap-2">
              <TrendingUp className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm text-primary">Learning Path Insight</p>
                <p className="text-sm text-muted-foreground mt-1">{learningPath}</p>
              </div>
            </div>
          </div>
        )}

        {recommendations.length === 0 ? (
          <div className="text-center py-8">
            <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              No new course recommendations at this time.
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Complete more lessons to get personalized suggestions!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recommendations.map((rec, index) => (
              <div
                key={rec.courseId || index}
                className="p-4 border rounded-lg hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium truncate">{rec.courseTitle}</h4>
                      <Badge className={getPriorityColor(rec.priority)}>
                        {rec.priority}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {rec.reason}
                    </p>
                    {rec.course && (
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span>{rec.course.duration_months} months</span>
                        <span className="font-medium text-primary">
                          {formatPrice(rec.course)}
                        </span>
                      </div>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/register?course=${rec.course?.id}`)}
                  >
                    Enroll
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Button
          variant="outline"
          className="w-full"
          onClick={() => navigate("/courses")}
        >
          <BookOpen className="h-4 w-4 mr-2" />
          Browse All Courses
        </Button>
      </CardContent>
    </Card>
  );
}
