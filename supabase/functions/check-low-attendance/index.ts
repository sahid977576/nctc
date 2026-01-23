import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");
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
    if (!BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY not configured");
    }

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
      return new Response(
        JSON.stringify({ message: "No students with low attendance", alertsSent: 0 }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Found ${lowAttendanceStudents.length} students with low attendance`);

    const appUrl = Deno.env.get("APP_URL") || "https://nctc.lovable.app";
    let studentEmailsSent = 0;
    let teacherEmailsSent = 0;

    // Send emails to students
    for (const student of lowAttendanceStudents) {
      const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: { name: "NCTC", email: "noreply@nctc.in.net" },
          to: [{ email: student.studentEmail, name: student.studentName }],
          subject: `⚠️ Low Attendance Alert - ${student.courseName}`,
          htmlContent: `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: 'Segoe UI', sans-serif; margin: 0; padding: 0; background: #f5f5f5; }
                .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 30px; text-align: center; }
                .content { padding: 30px; }
                .alert-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin-bottom: 20px; border-radius: 4px; }
                .stats { background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; }
                .stat-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e2e8f0; }
                .stat-row:last-child { border-bottom: none; }
                .percentage { font-size: 32px; font-weight: bold; color: #dc2626; text-align: center; margin: 20px 0; }
                .btn { display: inline-block; background: #1e3a5f; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; margin-top: 20px; }
                .footer { background: #f8fafc; padding: 20px; text-align: center; color: #64748b; font-size: 12px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>⚠️ Low Attendance Alert</h1>
                </div>
                <div class="content">
                  <p>Dear <strong>${student.studentName}</strong>,</p>
                  
                  <div class="alert-box">
                    <strong>Your attendance in ${student.courseName} is below the required threshold.</strong>
                  </div>
                  
                  <div class="percentage">${student.percentage}%</div>
                  <p style="text-align: center; color: #64748b;">Current Attendance</p>
                  
                  <div class="stats">
                    <div class="stat-row">
                      <span>Course</span>
                      <strong>${student.courseName}</strong>
                    </div>
                    <div class="stat-row">
                      <span>Total Classes</span>
                      <strong>${student.totalClasses}</strong>
                    </div>
                    <div class="stat-row">
                      <span>Attended</span>
                      <strong>${student.attendedClasses}</strong>
                    </div>
                    <div class="stat-row">
                      <span>Required</span>
                      <strong>${LOW_ATTENDANCE_THRESHOLD}%</strong>
                    </div>
                  </div>
                  
                  <p>Please ensure you attend upcoming live classes to improve your attendance. Low attendance may affect your course completion.</p>
                  
                  <center>
                    <a href="${appUrl}/student/attendance" class="btn">View My Attendance</a>
                  </center>
                </div>
                <div class="footer">
                  <p>National Computer Training Centre</p>
                </div>
              </div>
            </body>
            </html>
          `,
        }),
      });

      if (emailResponse.ok) {
        studentEmailsSent++;
      }
    }

    // Group students by teacher and send reports
    if (notifyTeachers) {
      const teacherStudents = new Map<string, StudentAttendance[]>();
      
      for (const student of lowAttendanceStudents) {
        if (student.teacherEmail) {
          const key = student.teacherEmail;
          if (!teacherStudents.has(key)) {
            teacherStudents.set(key, []);
          }
          teacherStudents.get(key)!.push(student);
        }
      }

      for (const [teacherEmail, students] of teacherStudents) {
        const teacherName = students[0].teacherName || "Teacher";
        const studentRows = students.map(s => `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${s.studentName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${s.courseName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">
              <span style="color: ${s.percentage < 50 ? '#dc2626' : '#f59e0b'}; font-weight: bold;">${s.percentage}%</span>
            </td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${s.attendedClasses}/${s.totalClasses}</td>
          </tr>
        `).join("");

        const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": BREVO_API_KEY,
          },
          body: JSON.stringify({
            sender: { name: "NCTC", email: "noreply@nctc.in.net" },
            to: [{ email: teacherEmail, name: teacherName }],
            subject: `📊 Low Attendance Report - ${students.length} Students Need Attention`,
            htmlContent: `
              <!DOCTYPE html>
              <html>
              <head>
                <style>
                  body { font-family: 'Segoe UI', sans-serif; margin: 0; padding: 0; background: #f5f5f5; }
                  .container { max-width: 700px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
                  .header { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; text-align: center; }
                  .content { padding: 30px; }
                  table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                  th { background: #f8fafc; padding: 12px; text-align: left; font-weight: 600; color: #475569; }
                  .footer { background: #f8fafc; padding: 20px; text-align: center; color: #64748b; font-size: 12px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1>📊 Low Attendance Report</h1>
                    <p>${students.length} students require attention</p>
                  </div>
                  <div class="content">
                    <p>Dear <strong>${teacherName}</strong>,</p>
                    <p>The following students have attendance below ${LOW_ATTENDANCE_THRESHOLD}%:</p>
                    
                    <table>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Course</th>
                          <th>Attendance</th>
                          <th>Classes</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${studentRows}
                      </tbody>
                    </table>
                    
                    <p>Please follow up with these students to help improve their attendance.</p>
                  </div>
                  <div class="footer">
                    <p>National Computer Training Centre</p>
                  </div>
                </div>
              </body>
              </html>
            `,
          }),
        });

        if (emailResponse.ok) {
          teacherEmailsSent++;
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Low attendance alerts sent`,
        studentsNotified: studentEmailsSent,
        teachersNotified: teacherEmailsSent,
        totalLowAttendance: lowAttendanceStudents.length,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );

  } catch (error: any) {
    console.error("Error checking low attendance:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
