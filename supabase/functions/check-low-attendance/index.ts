import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const LOW_ATTENDANCE_THRESHOLD = 70;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface StudentAttendance {
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseName: string;
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
  teacherEmail?: string;
  teacherName?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { notifyTeachers = true } = await req.json().catch(() => ({}));

    console.log("Checking for low attendance students...");

    // Get all completed/live classes
    const { data: allClasses, error: classError } = await supabase
      .from("live_classes")
      .select("id, course_id, title")
      .in("status", ["completed", "live"]);

    if (classError) throw classError;

    if (!allClasses || allClasses.length === 0) {
      return new Response(
        JSON.stringify({ message: "No completed classes found", alertsSent: 0 }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Get all enrollments with student and course info
    const { data: enrollments, error: enrollError } = await supabase
      .from("enrollments")
      .select(`
        student_id,
        course_id,
        courses(id, title, teacher_id)
      `)
      .in("status", ["active", "completed"]);

    if (enrollError) throw enrollError;

    // Get all attendance records
    const { data: attendanceRecords, error: attError } = await supabase
      .from("live_class_attendees")
      .select("student_id, live_class_id");

    if (attError) throw attError;

    // Get student profiles
    const studentIds = [...new Set(enrollments?.map(e => e.student_id) || [])];
    const { data: students } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", studentIds);

    const studentMap = new Map(students?.map(s => [s.id, s]) || []);

    // Get teacher profiles if notifying teachers
    const teacherIds = [...new Set(enrollments?.map(e => (e.courses as any)?.teacher_id).filter(Boolean) || [])];
    let teacherMap = new Map();
    
    if (notifyTeachers && teacherIds.length > 0) {
      const { data: teachers } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", teacherIds);
      teacherMap = new Map(teachers?.map(t => [t.id, t]) || []);
    }

    // Calculate attendance per student per course
    const lowAttendanceStudents: StudentAttendance[] = [];

    for (const enrollment of enrollments || []) {
      const courseId = enrollment.course_id;
      const studentId = enrollment.student_id;
      const student = studentMap.get(studentId);
      const course = enrollment.courses as any;

      if (!student?.email || !course) continue;

      // Count classes for this course
      const courseClasses = allClasses.filter(c => c.course_id === courseId);
      const totalClasses = courseClasses.length;

      if (totalClasses < 3) continue; // Need at least 3 classes to calculate meaningful attendance

      // Count attended classes
      const classIds = courseClasses.map(c => c.id);
      const attendedClasses = attendanceRecords?.filter(
        ar => ar.student_id === studentId && classIds.includes(ar.live_class_id)
      ).length || 0;

      const percentage = Math.round((attendedClasses / totalClasses) * 100);

      if (percentage < LOW_ATTENDANCE_THRESHOLD) {
        const teacher = course.teacher_id ? teacherMap.get(course.teacher_id) : null;
        
        lowAttendanceStudents.push({
          studentId,
          studentName: student.full_name,
          studentEmail: student.email,
          courseId,
          courseName: course.title,
          totalClasses,
          attendedClasses,
          percentage,
          teacherEmail: teacher?.email,
          teacherName: teacher?.full_name,
        });
      }
    }

    if (lowAttendanceStudents.length === 0) {
      console.log("No students with low attendance found");
      return new Response(
        JSON.stringify({ message: "No low attendance alerts needed", alertsSent: 0 }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Found ${lowAttendanceStudents.length} students with low attendance`);

    let studentAlertsSent = 0;
    let teacherAlertsSent = 0;

    // Send student alerts
    for (const student of lowAttendanceStudents) {
      const appUrl = Deno.env.get("APP_URL") || "https://nctc.lovable.app";
      
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "NCTC <onboarding@resend.dev>",
          to: [student.studentEmail],
          subject: `⚠️ Low Attendance Alert: ${student.courseName}`,
          html: `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="font-family: 'Segoe UI', sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px;">
              <div style="max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                  <h1 style="color: white; margin: 0; font-size: 24px;">⚠️ Attendance Alert</h1>
                  <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Your live class attendance needs attention</p>
                </div>
                <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
                  <p style="color: #333; font-size: 16px;">Dear <strong>${student.studentName}</strong>,</p>
                  
                  <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                    <p style="margin: 0; color: #92400e; font-size: 18px; font-weight: bold;">
                      Your attendance is at ${student.percentage}%
                    </p>
                    <p style="margin: 10px 0 0; color: #92400e;">
                      Minimum required: ${LOW_ATTENDANCE_THRESHOLD}%
                    </p>
                  </div>
                  
                  <div style="background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0;">
                    <h3 style="margin: 0 0 15px; color: #333;">Course: ${student.courseName}</h3>
                    <table style="width: 100%;">
                      <tr>
                        <td style="padding: 8px 0; color: #666;">Total Live Classes:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500; text-align: right;">${student.totalClasses}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">Classes Attended:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500; text-align: right;">${student.attendedClasses}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">Classes Missed:</td>
                        <td style="padding: 8px 0; color: #dc2626; font-weight: 500; text-align: right;">${student.totalClasses - student.attendedClasses}</td>
                      </tr>
                    </table>
                  </div>
                  
                  <p style="color: #666; font-size: 14px; line-height: 1.6;">
                    Regular attendance in live classes is important for your learning progress. Please make sure to attend upcoming sessions to improve your attendance percentage.
                  </p>
                  
                  <div style="text-align: center; margin: 25px 0;">
                    <a href="${appUrl}/student/live-classes" style="display: inline-block; background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                      View Upcoming Classes
                    </a>
                  </div>
                  
                  <p style="color: #999; font-size: 12px; text-align: center; margin-top: 20px;">
                    If you have any concerns, please contact your teacher or the administration.
                  </p>
                </div>
              </div>
            </body>
            </html>
          `,
        }),
      });

      studentAlertsSent++;
    }

    // Send teacher notifications (grouped by teacher)
    if (notifyTeachers) {
      const teacherNotifications = new Map<string, StudentAttendance[]>();
      
      for (const student of lowAttendanceStudents) {
        if (student.teacherEmail) {
          const existing = teacherNotifications.get(student.teacherEmail) || [];
          existing.push(student);
          teacherNotifications.set(student.teacherEmail, existing);
        }
      }

      for (const [teacherEmail, students] of teacherNotifications) {
        const teacherName = students[0].teacherName || "Teacher";
        const studentRows = students.map(s => `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #eee;">${s.studentName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee;">${s.courseName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center; color: #dc2626; font-weight: bold;">${s.percentage}%</td>
            <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${s.attendedClasses}/${s.totalClasses}</td>
          </tr>
        `).join("");

        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: "NCTC <onboarding@resend.dev>",
            to: [teacherEmail],
            subject: `📊 Low Attendance Report: ${students.length} student(s) need attention`,
            html: `
              <!DOCTYPE html>
              <html>
              <head><meta charset="utf-8"></head>
              <body style="font-family: 'Segoe UI', sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px;">
                <div style="max-width: 700px; margin: 0 auto;">
                  <div style="background: linear-gradient(135deg, #1e3a5f, #2d5a87); padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                    <h1 style="color: white; margin: 0; font-size: 24px;">📊 Low Attendance Report</h1>
                    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Students with attendance below ${LOW_ATTENDANCE_THRESHOLD}%</p>
                  </div>
                  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
                    <p style="color: #333; font-size: 16px;">Dear <strong>${teacherName}</strong>,</p>
                    
                    <p style="color: #666; line-height: 1.6;">
                      The following ${students.length} student(s) in your courses have attendance below the ${LOW_ATTENDANCE_THRESHOLD}% threshold:
                    </p>
                    
                    <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                      <thead>
                        <tr style="background: #f8f9fa;">
                          <th style="padding: 12px; text-align: left; border-bottom: 2px solid #ddd;">Student</th>
                          <th style="padding: 12px; text-align: left; border-bottom: 2px solid #ddd;">Course</th>
                          <th style="padding: 12px; text-align: center; border-bottom: 2px solid #ddd;">Attendance</th>
                          <th style="padding: 12px; text-align: center; border-bottom: 2px solid #ddd;">Classes</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${studentRows}
                      </tbody>
                    </table>
                    
                    <p style="color: #666; font-size: 14px; line-height: 1.6;">
                      You may want to reach out to these students to encourage better participation in live classes.
                    </p>
                    
                    <p style="color: #999; font-size: 12px; text-align: center; margin-top: 20px;">
                      This is an automated notification from NCTC.
                    </p>
                  </div>
                </div>
              </body>
              </html>
            `,
          }),
        });

        teacherAlertsSent++;
      }
    }

    console.log(`Sent ${studentAlertsSent} student alerts and ${teacherAlertsSent} teacher reports`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Low attendance alerts sent`,
        studentAlertsSent,
        teacherAlertsSent,
        totalStudentsAffected: lowAttendanceStudents.length,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in check-low-attendance:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
