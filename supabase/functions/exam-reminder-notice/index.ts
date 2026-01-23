import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find exams starting in the next 24 hours that don't have a reminder notice yet
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const { data: upcomingExams, error: examsError } = await supabase
      .from("exams")
      .select(`
        id,
        title,
        start_date,
        duration_minutes,
        total_marks,
        course_id,
        courses(title)
      `)
      .eq("status", "published")
      .gte("start_date", now.toISOString())
      .lte("start_date", in24Hours.toISOString());

    if (examsError) {
      console.error("Error fetching exams:", examsError);
      throw examsError;
    }

    console.log(`Found ${upcomingExams?.length || 0} upcoming exams in next 24 hours`);

    let noticesCreated = 0;

    for (const exam of upcomingExams || []) {
      // Check if reminder notice already exists for this exam
      const { data: existingNotice } = await supabase
        .from("noticeboard")
        .select("id")
        .eq("notice_type", "exam_reminder")
        .like("content", `%${exam.title}%`)
        .gte("created_at", new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString())
        .limit(1);

      if (existingNotice && existingNotice.length > 0) {
        console.log(`Reminder already exists for exam: ${exam.title}`);
        continue;
      }

      // Calculate time until exam
      const examDate = new Date(exam.start_date);
      const hoursUntil = Math.round((examDate.getTime() - now.getTime()) / (1000 * 60 * 60));
      
      // Format exam date for display
      const examDateStr = examDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata"
      });

      const courseTitle = (exam.courses as any)?.title || "Course";
      
      const noticeContent = `⏰ <strong>Exam Reminder:</strong> "${exam.title}" for <strong>${courseTitle}</strong> starts in <strong>${hoursUntil} hours</strong> (${examDateStr}). ` +
        `Duration: ${exam.duration_minutes} mins | Total Marks: ${exam.total_marks}. ` +
        `📝 Prepare well and be ready on time! Good luck! 🍀`;

      const { error: insertError } = await supabase
        .from("noticeboard")
        .insert({
          content: noticeContent,
          notice_type: "exam_reminder",
          priority: 9,
          related_course_id: exam.course_id,
          expires_at: exam.start_date, // Expire when exam starts
        });

      if (insertError) {
        console.error(`Error creating notice for exam ${exam.title}:`, insertError);
      } else {
        console.log(`Created reminder notice for exam: ${exam.title}`);
        noticesCreated++;
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Created ${noticesCreated} exam reminder notices`,
        examsChecked: upcomingExams?.length || 0
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in exam-reminder-notice:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
