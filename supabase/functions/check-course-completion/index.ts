import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CompletionCheckRequest {
  studentId: string;
  courseId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { studentId, courseId }: CompletionCheckRequest = await req.json();

    console.log(`Checking completion for student ${studentId} in course ${courseId}`);

    // Check if certificate already exists
    const { data: existingCert } = await supabase
      .from("certificates")
      .select("id")
      .eq("student_id", studentId)
      .eq("course_id", courseId)
      .eq("status", "issued")
      .maybeSingle();

    if (existingCert) {
      console.log("Certificate already exists");
      return new Response(
        JSON.stringify({ success: false, message: "Certificate already exists" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Get all modules for the course
    const { data: modules } = await supabase
      .from("modules")
      .select("id")
      .eq("course_id", courseId)
      .eq("is_published", true);

    if (!modules || modules.length === 0) {
      console.log("No modules found");
      return new Response(
        JSON.stringify({ success: false, message: "No modules found" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const moduleIds = modules.map(m => m.id);

    // Get all lessons for these modules
    const { data: lessons } = await supabase
      .from("lessons")
      .select("id")
      .in("module_id", moduleIds)
      .eq("is_published", true);

    if (!lessons || lessons.length === 0) {
      console.log("No lessons found");
      return new Response(
        JSON.stringify({ success: false, message: "No lessons found" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const lessonIds = lessons.map(l => l.id);

    // Check student progress for all lessons
    const { data: progress } = await supabase
      .from("student_progress")
      .select("lesson_id, completed")
      .eq("student_id", studentId)
      .in("lesson_id", lessonIds);

    const completedLessons = (progress || []).filter(p => p.completed).length;
    const allLessonsCompleted = completedLessons >= lessons.length;

    console.log(`Lessons: ${completedLessons}/${lessons.length}, All completed: ${allLessonsCompleted}`);

    if (!allLessonsCompleted) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: "Not all lessons completed",
          progress: { completed: completedLessons, total: lessons.length }
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Check if there's an exam for this course and if student passed
    const { data: exams } = await supabase
      .from("exams")
      .select("id, passing_marks, total_marks")
      .eq("course_id", courseId)
      .in("status", ["published", "closed"]);

    let examPassed = true;
    let finalScore: number | null = null;
    let grade: string | null = null;

    if (exams && exams.length > 0) {
      // Check submissions for all course exams
      const examIds = exams.map(e => e.id);
      const { data: submissions } = await supabase
        .from("exam_submissions")
        .select("exam_id, passed, percentage, status")
        .eq("student_id", studentId)
        .in("exam_id", examIds)
        .eq("status", "graded");

      // All exams must be passed
      for (const exam of exams) {
        const submission = submissions?.find(s => s.exam_id === exam.id);
        if (!submission || !submission.passed) {
          examPassed = false;
          break;
        }
      }

      // Calculate average score from all passed exams
      if (examPassed && submissions && submissions.length > 0) {
        const avgPercentage = submissions.reduce((sum, s) => sum + (s.percentage || 0), 0) / submissions.length;
        finalScore = avgPercentage;
        
        // Determine grade
        if (avgPercentage >= 90) grade = "A+";
        else if (avgPercentage >= 80) grade = "A";
        else if (avgPercentage >= 70) grade = "B+";
        else if (avgPercentage >= 60) grade = "B";
        else if (avgPercentage >= 50) grade = "C";
        else grade = "D";
      }

      console.log(`Exams passed: ${examPassed}, Score: ${finalScore}, Grade: ${grade}`);
    }

    if (!examPassed) {
      return new Response(
        JSON.stringify({ success: false, message: "Exam not passed" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // All conditions met - generate certificate
    const { data: certNum, error: numError } = await supabase.rpc("generate_certificate_number");
    if (numError) throw numError;

    const { error: insertError } = await supabase.from("certificates").insert({
      student_id: studentId,
      course_id: courseId,
      certificate_number: certNum,
      grade,
      final_score: finalScore,
      status: "issued",
      issue_date: new Date().toISOString(),
    });

    if (insertError) throw insertError;

    console.log(`Certificate ${certNum} issued successfully!`);

    // Get student and course details for email
    const [{ data: student }, { data: course }] = await Promise.all([
      supabase.from("profiles").select("full_name, email").eq("id", studentId).single(),
      supabase.from("courses").select("title").eq("id", courseId).single(),
    ]);

    // Send email notification
    if (student?.email && RESEND_API_KEY) {
      const issueDate = new Date().toLocaleDateString('en-US', { 
        year: 'numeric', month: 'long', day: 'numeric' 
      });

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "NCTC <onboarding@resend.dev>",
          to: [student.email],
          subject: `🎓 Congratulations! Your Certificate for ${course?.title} is Ready`,
          html: `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="font-family: 'Segoe UI', sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px;">
              <div style="max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
                  <h1 style="color: white; margin: 0;">🎓 Congratulations!</h1>
                  <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Your Certificate Has Been Issued</p>
                </div>
                <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px;">
                  <p style="font-size: 18px; color: #333;">Dear <strong>${student.full_name}</strong>,</p>
                  <p style="color: #555;">You have successfully completed <strong style="color: #d97706;">${course?.title}</strong>!</p>
                  <div style="background: #fef3c7; border-left: 4px solid #d97706; padding: 20px; margin: 25px 0;">
                    <h3 style="margin: 0 0 15px; color: #92400e;">Certificate Details</h3>
                    <p style="margin: 5px 0; color: #78350f;"><strong>Certificate Number:</strong> ${certNum}</p>
                    <p style="margin: 5px 0; color: #78350f;"><strong>Course:</strong> ${course?.title}</p>
                    <p style="margin: 5px 0; color: #78350f;"><strong>Issue Date:</strong> ${issueDate}</p>
                    ${grade ? `<p style="margin: 5px 0; color: #78350f;"><strong>Grade:</strong> ${grade}</p>` : ''}
                    ${finalScore ? `<p style="margin: 5px 0; color: #78350f;"><strong>Score:</strong> ${finalScore.toFixed(1)}%</p>` : ''}
                  </div>
                  <p style="color: #555;">You can download your certificate from your student dashboard.</p>
                </div>
              </div>
            </body>
            </html>
          `,
        }),
      });
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Certificate issued successfully",
        certificateNumber: certNum,
        grade,
        finalScore
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in check-course-completion:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
