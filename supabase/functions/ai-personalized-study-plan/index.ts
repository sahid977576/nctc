import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { studentId, courseId } = await req.json();

    if (!studentId) {
      return new Response(
        JSON.stringify({ error: "Student ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get student profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", studentId)
      .single();

    // Get student's enrollments and courses
    const enrollmentsQuery = supabase
      .from("enrollments")
      .select(`
        id,
        status,
        course:courses (
          id,
          title,
          description,
          duration_months
        )
      `)
      .eq("student_id", studentId)
      .eq("status", "active");

    if (courseId) {
      enrollmentsQuery.eq("course_id", courseId);
    }

    const { data: enrollments } = await enrollmentsQuery;

    // Get student progress
    const { data: progress } = await supabase
      .from("student_progress")
      .select(`
        lesson_id,
        completed,
        progress_percentage,
        time_spent_minutes,
        completed_at,
        lesson:lessons (
          id,
          title,
          duration_minutes,
          module:modules (
            id,
            title,
            course_id
          )
        )
      `)
      .eq("student_id", studentId);

    // Get exam submissions
    const { data: examSubmissions } = await supabase
      .from("exam_submissions")
      .select(`
        id,
        score,
        total_marks,
        percentage,
        passed,
        status,
        submitted_at,
        exam:exams (
          id,
          title,
          course_id,
          passing_marks
        )
      `)
      .eq("student_id", studentId)
      .eq("status", "graded");

    // Get daily assignments
    const { data: assignments } = await supabase
      .from("daily_assignments")
      .select("*")
      .eq("student_id", studentId)
      .order("assignment_date", { ascending: false })
      .limit(30);

    // Get live class attendance
    const { data: attendance } = await supabase
      .from("live_class_attendees")
      .select(`
        id,
        joined_at,
        left_at,
        live_class:live_classes (
          id,
          title,
          course_id,
          scheduled_at,
          duration_minutes
        )
      `)
      .eq("student_id", studentId);

    // Calculate performance metrics
    const performanceMetrics = calculatePerformanceMetrics(
      enrollments || [],
      progress || [],
      examSubmissions || [],
      assignments || [],
      attendance || []
    );

    // Generate AI study plan
    const prompt = buildStudyPlanPrompt(
      profile?.full_name || "Student",
      enrollments || [],
      performanceMetrics
    );

    const aiResponse = await fetch("https://lovable.dev/api/llm-proxy/openrouter/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are an expert educational consultant AI that creates personalized study plans. 
            Analyze the student's performance data and create a comprehensive, actionable study plan.
            Always respond with valid JSON in the exact format specified.`
          },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 2048,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", errorText);
      throw new Error("Failed to generate study plan");
    }

    const aiData = await aiResponse.json();
    const responseContent = aiData.choices?.[0]?.message?.content;

    if (!responseContent) {
      throw new Error("No response from AI");
    }

    // Parse the AI response
    let studyPlan;
    try {
      const jsonMatch = responseContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        studyPlan = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Invalid JSON response");
      }
    } catch (e) {
      console.error("Failed to parse AI response:", responseContent);
      // Return a default study plan
      studyPlan = generateDefaultStudyPlan(performanceMetrics, enrollments || []);
    }

    // Save milestones to database for tracking
    if (studyPlan.milestones && studyPlan.milestones.length > 0) {
      try {
        // Check if milestones already exist for this student
        const { data: existingMilestones } = await supabase
          .from("study_plan_milestones")
          .select("id")
          .eq("student_id", studentId)
          .limit(1);

        // Only insert if no milestones exist (to preserve user's progress)
        if (!existingMilestones || existingMilestones.length === 0) {
          const milestonesToInsert = studyPlan.milestones.map((m: any) => ({
            student_id: studentId,
            course_id: courseId || null,
            title: m.title,
            target_date: m.targetDate,
            criteria: m.criteria,
            status: "pending",
          }));

          const { error: insertError } = await supabase
            .from("study_plan_milestones")
            .insert(milestonesToInsert);

          if (insertError) {
            console.error("Failed to save milestones:", insertError);
          } else {
            console.log(`Saved ${milestonesToInsert.length} milestones for student ${studentId}`);
          }
        }
      } catch (milestoneError) {
        console.error("Error saving milestones:", milestoneError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        studentName: profile?.full_name,
        performanceMetrics,
        studyPlan,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error generating study plan:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate study plan" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

interface PerformanceMetrics {
  overallProgress: number;
  averageExamScore: number;
  assignmentCompletionRate: number;
  attendanceRate: number;
  totalStudyTime: number;
  strengths: string[];
  weaknesses: string[];
  courseProgress: Record<string, {
    courseName: string;
    progress: number;
    examAverage: number;
    lessonsCompleted: number;
    totalLessons: number;
  }>;
}

function calculatePerformanceMetrics(
  enrollments: any[],
  progress: any[],
  examSubmissions: any[],
  assignments: any[],
  attendance: any[]
): PerformanceMetrics {
  // Calculate overall progress
  const completedLessons = progress.filter(p => p.completed).length;
  const totalLessons = progress.length || 1;
  const overallProgress = Math.round((completedLessons / totalLessons) * 100);

  // Calculate average exam score
  const gradedExams = examSubmissions.filter(e => e.percentage !== null);
  const averageExamScore = gradedExams.length > 0
    ? Math.round(gradedExams.reduce((sum, e) => sum + (e.percentage || 0), 0) / gradedExams.length)
    : 0;

  // Calculate assignment completion rate
  const completedAssignments = assignments.filter(a => a.status === "completed").length;
  const assignmentCompletionRate = assignments.length > 0
    ? Math.round((completedAssignments / assignments.length) * 100)
    : 0;

  // Calculate attendance rate
  const attendanceRate = attendance.length > 0 ? Math.round((attendance.length / (enrollments.length * 10)) * 100) : 0;

  // Calculate total study time
  const totalStudyTime = progress.reduce((sum, p) => sum + (p.time_spent_minutes || 0), 0);

  // Identify strengths and weaknesses
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (overallProgress >= 70) strengths.push("Good lesson completion rate");
  else if (overallProgress < 40) weaknesses.push("Need to complete more lessons");

  if (averageExamScore >= 75) strengths.push("Strong exam performance");
  else if (averageExamScore < 50 && gradedExams.length > 0) weaknesses.push("Exam scores need improvement");

  if (assignmentCompletionRate >= 80) strengths.push("Consistent with assignments");
  else if (assignmentCompletionRate < 50) weaknesses.push("Missing daily assignments");

  if (attendanceRate >= 75) strengths.push("Good class attendance");
  else if (attendanceRate < 50) weaknesses.push("Low live class attendance");

  // Calculate per-course progress
  const courseProgress: Record<string, any> = {};
  
  for (const enrollment of enrollments) {
    const course = enrollment.course;
    if (!course) continue;

    const courseId = course.id;
    const courseLessons = progress.filter(p => p.lesson?.module?.course_id === courseId);
    const courseExams = examSubmissions.filter(e => e.exam?.course_id === courseId);
    
    const lessonsCompleted = courseLessons.filter(l => l.completed).length;
    const totalCourseLessons = courseLessons.length || 1;
    const courseExamAvg = courseExams.length > 0
      ? Math.round(courseExams.reduce((sum, e) => sum + (e.percentage || 0), 0) / courseExams.length)
      : 0;

    courseProgress[courseId] = {
      courseName: course.title,
      progress: Math.round((lessonsCompleted / totalCourseLessons) * 100),
      examAverage: courseExamAvg,
      lessonsCompleted,
      totalLessons: totalCourseLessons,
    };
  }

  return {
    overallProgress,
    averageExamScore,
    assignmentCompletionRate,
    attendanceRate,
    totalStudyTime,
    strengths,
    weaknesses,
    courseProgress,
  };
}

function buildStudyPlanPrompt(
  studentName: string,
  enrollments: any[],
  metrics: PerformanceMetrics
): string {
  const courses = enrollments.map(e => e.course?.title).filter(Boolean).join(", ");
  
  return `
Create a personalized study plan for ${studentName} based on their performance data.

**Enrolled Courses:** ${courses || "No active courses"}

**Performance Metrics:**
- Overall Progress: ${metrics.overallProgress}%
- Average Exam Score: ${metrics.averageExamScore}%
- Assignment Completion: ${metrics.assignmentCompletionRate}%
- Attendance Rate: ${metrics.attendanceRate}%
- Total Study Time: ${metrics.totalStudyTime} minutes

**Strengths:** ${metrics.strengths.join(", ") || "None identified yet"}
**Weaknesses:** ${metrics.weaknesses.join(", ") || "None identified yet"}

**Course-wise Progress:**
${Object.entries(metrics.courseProgress).map(([id, data]: [string, any]) => 
  `- ${data.courseName}: ${data.progress}% complete, Exam Avg: ${data.examAverage}%`
).join("\n") || "No course data available"}

Create a detailed, actionable study plan. Respond with ONLY valid JSON in this exact format:
{
  "summary": "Brief overview of the student's current status and main focus areas",
  "weeklyGoals": [
    {
      "goal": "Specific goal description",
      "priority": "high|medium|low",
      "estimatedHours": 5
    }
  ],
  "dailySchedule": {
    "monday": ["Task 1", "Task 2"],
    "tuesday": ["Task 1", "Task 2"],
    "wednesday": ["Task 1", "Task 2"],
    "thursday": ["Task 1", "Task 2"],
    "friday": ["Task 1", "Task 2"],
    "saturday": ["Task 1", "Task 2"],
    "sunday": ["Task 1 (light review)"]
  },
  "focusAreas": [
    {
      "area": "Area name",
      "reason": "Why this needs focus",
      "actionItems": ["Action 1", "Action 2"]
    }
  ],
  "studyTechniques": [
    {
      "technique": "Technique name",
      "description": "How to apply it",
      "bestFor": "What content/situation it's best for"
    }
  ],
  "milestones": [
    {
      "title": "Milestone name",
      "targetDate": "2 weeks",
      "criteria": "How to measure success"
    }
  ],
  "motivationalMessage": "Personalized encouragement message"
}`;
}

function generateDefaultStudyPlan(metrics: PerformanceMetrics, enrollments: any[]) {
  return {
    summary: `Based on your current progress of ${metrics.overallProgress}%, we've created a personalized plan to help you improve.`,
    weeklyGoals: [
      {
        goal: "Complete at least 3 lessons from your enrolled courses",
        priority: "high",
        estimatedHours: 6
      },
      {
        goal: "Practice with daily assignments every day",
        priority: "high",
        estimatedHours: 5
      },
      {
        goal: "Review notes and prepare for upcoming exams",
        priority: "medium",
        estimatedHours: 3
      }
    ],
    dailySchedule: {
      monday: ["Watch 1 lesson video", "Complete daily assignment", "Review previous notes"],
      tuesday: ["Watch 1 lesson video", "Complete daily assignment", "Practice exercises"],
      wednesday: ["Watch 1 lesson video", "Complete daily assignment", "Attend live class if scheduled"],
      thursday: ["Review week's lessons", "Complete daily assignment", "Work on weak areas"],
      friday: ["Watch 1 lesson video", "Complete daily assignment", "Self-assessment quiz"],
      saturday: ["Catch up on missed content", "Extra practice on difficult topics"],
      sunday: ["Light review", "Plan for next week"]
    },
    focusAreas: metrics.weaknesses.map(weakness => ({
      area: weakness,
      reason: "Identified as an area needing improvement",
      actionItems: ["Dedicate extra time to this area", "Seek help if needed", "Practice regularly"]
    })),
    studyTechniques: [
      {
        technique: "Pomodoro Technique",
        description: "Study for 25 minutes, take a 5-minute break. After 4 sessions, take a longer break.",
        bestFor: "Maintaining focus during long study sessions"
      },
      {
        technique: "Active Recall",
        description: "After studying, close your materials and try to recall what you learned.",
        bestFor: "Improving memory retention"
      },
      {
        technique: "Spaced Repetition",
        description: "Review material at increasing intervals over time.",
        bestFor: "Long-term retention of concepts"
      }
    ],
    milestones: [
      {
        title: "Complete 50% of current course",
        targetDate: "2 weeks",
        criteria: "All lessons up to midpoint completed and quizzed"
      },
      {
        title: "Achieve 75% average on assignments",
        targetDate: "3 weeks",
        criteria: "Rolling average of last 10 assignments"
      }
    ],
    motivationalMessage: "Every expert was once a beginner. Stay consistent, and you'll see great results!"
  };
}
