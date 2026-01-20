import { jsPDF } from "jspdf";
import { format } from "date-fns";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";

interface MarksheetData {
  studentName: string;
  rollNumber?: string;
  registrationNumber?: string;
  courseName: string;
  examTitle: string;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  grade: string;
  submittedAt: string;
  gradedAt?: string;
  feedback?: string;
  marksheetNumber?: string;
}

interface TemplateSettings {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  header_text: string;
  signature_title: string;
  signature_image_url: string | null;
  logo_url: string | null;
}

const defaultTemplate: TemplateSettings = {
  primary_color: "#1e3a5f",
  secondary_color: "#c9a227",
  accent_color: "#2d5a87",
  header_text: "NATIONAL COMPUTER TRAINING CENTER",
  signature_title: "Director",
  signature_image_url: null,
  logo_url: null,
};

const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};

const getTemplateSettings = async (): Promise<TemplateSettings> => {
  try {
    const { data } = await supabase
      .from("certificate_templates")
      .select("*")
      .eq("is_default", true)
      .single();

    if (!data) return defaultTemplate;

    return {
      primary_color: data.primary_color || defaultTemplate.primary_color,
      secondary_color: data.secondary_color || defaultTemplate.secondary_color,
      accent_color: data.accent_color || defaultTemplate.accent_color,
      header_text: data.header_text || defaultTemplate.header_text,
      signature_title: data.signature_title || defaultTemplate.signature_title,
      signature_image_url: data.signature_image_url || null,
      logo_url: data.logo_url || null,
    };
  } catch {
    return defaultTemplate;
  }
};

export const generateMarksheetPDF = async (data: MarksheetData) => {
  const template = await getTemplateSettings();
  const primaryRgb = hexToRgb(template.primary_color);
  const secondaryRgb = hexToRgb(template.secondary_color);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Generate QR code for verification - positioned top right
  let qrCodeDataUrl = "";
  const verificationUrl = `${window.location.origin}/verify-marksheet?marksheet=${encodeURIComponent(data.marksheetNumber || "")}`;
  
  try {
    qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 150,
      margin: 1,
      color: { dark: template.primary_color, light: "#FFFFFF" },
    });
  } catch (err) {
    console.error("Failed to generate QR code:", err);
  }

  // Load signature image
  let signatureDataUrl = "";
  if (template.signature_image_url) {
    try {
      const response = await fetch(template.signature_image_url);
      const blob = await response.blob();
      signatureDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.error("Failed to load signature:", err);
    }
  }

  // Background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Border
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(2);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Header background
  doc.setFillColor(...primaryRgb);
  doc.rect(12, 12, pageWidth - 24, 35, "F");

  // Header text
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(template.header_text.toUpperCase(), pageWidth / 2, 28, { align: "center" });

  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text("EXAMINATION MARKSHEET", pageWidth / 2, 40, { align: "center" });

  // QR Code - TOP RIGHT under headline
  if (qrCodeDataUrl) {
    const qrSize = 22;
    const qrX = pageWidth - 12 - qrSize - 5; // Right side with padding
    const qrY = 50; // Just below the header
    doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    doc.setFontSize(6);
    doc.setTextColor(100, 100, 100);
    doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 4, { align: "center" });
  }

  // Marksheet Number - TOP RIGHT under QR
  if (data.marksheetNumber) {
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...primaryRgb);
    doc.text(`Marksheet No: ${data.marksheetNumber}`, pageWidth - 17, 80, { align: "right" });
  }

  // Student Info Section
  let yPos = 60;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("STUDENT INFORMATION", 20, yPos);
  
  doc.setDrawColor(...secondaryRgb);
  doc.line(20, yPos + 2, 120, yPos + 2);

  yPos += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);

  // Left column
  doc.text("Student Name:", 20, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.studentName, 55, yPos);

  yPos += 8;
  doc.setFont("helvetica", "normal");
  doc.text("Roll Number:", 20, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.rollNumber || "N/A", 55, yPos);

  // Registration Number
  if (data.registrationNumber) {
    yPos += 8;
    doc.setFont("helvetica", "normal");
    doc.text("Reg. Number:", 20, yPos);
    doc.setFont("helvetica", "bold");
    doc.text(data.registrationNumber, 55, yPos);
  }

  yPos += 8;
  doc.setFont("helvetica", "normal");
  doc.text("Course:", 20, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.courseName, 55, yPos);

  // Exam Info Section
  yPos += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("EXAMINATION DETAILS", 20, yPos);
  doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);

  yPos += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Exam Title:", 20, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.examTitle, 55, yPos);

  yPos += 10;
  doc.setFont("helvetica", "normal");
  doc.text("Exam Date:", 20, yPos);
  doc.text(format(new Date(data.submittedAt), "MMMM d, yyyy"), 55, yPos);

  if (data.gradedAt) {
    doc.text("Result Date:", 110, yPos);
    doc.text(format(new Date(data.gradedAt), "MMMM d, yyyy"), 145, yPos);
  }

  // Score Section - Styled box
  yPos += 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("SCORE SUMMARY", 20, yPos);
  doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);

  yPos += 10;

  // Score boxes
  const boxWidth = 50;
  const boxHeight = 35;
  const startX = 25;
  const gap = 12;

  // Marks Obtained Box
  doc.setFillColor(240, 240, 240);
  doc.roundedRect(startX, yPos, boxWidth, boxHeight, 3, 3, "F");
  doc.setDrawColor(...primaryRgb);
  doc.roundedRect(startX, yPos, boxWidth, boxHeight, 3, 3, "S");
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("MARKS OBTAINED", startX + boxWidth / 2, yPos + 8, { align: "center" });
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(`${data.score}`, startX + boxWidth / 2, yPos + 22, { align: "center" });

  // Total Marks Box
  const box2X = startX + boxWidth + gap;
  doc.setFillColor(240, 240, 240);
  doc.roundedRect(box2X, yPos, boxWidth, boxHeight, 3, 3, "F");
  doc.setDrawColor(...primaryRgb);
  doc.roundedRect(box2X, yPos, boxWidth, boxHeight, 3, 3, "S");
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("TOTAL MARKS", box2X + boxWidth / 2, yPos + 8, { align: "center" });
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(`${data.totalMarks}`, box2X + boxWidth / 2, yPos + 22, { align: "center" });

  // Percentage Box
  const box3X = box2X + boxWidth + gap;
  doc.setFillColor(240, 240, 240);
  doc.roundedRect(box3X, yPos, boxWidth, boxHeight, 3, 3, "F");
  doc.setDrawColor(...primaryRgb);
  doc.roundedRect(box3X, yPos, boxWidth, boxHeight, 3, 3, "S");
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("PERCENTAGE", box3X + boxWidth / 2, yPos + 8, { align: "center" });
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(`${data.percentage.toFixed(1)}%`, box3X + boxWidth / 2, yPos + 22, { align: "center" });

  // Result Section
  yPos += boxHeight + 15;
  
  // Grade and Status Box
  const resultBoxWidth = 80;
  const resultBoxHeight = 40;
  const statusColor = data.passed ? [34, 197, 94] as [number, number, number] : [239, 68, 68] as [number, number, number];
  
  // Grade Box
  doc.setFillColor(...secondaryRgb);
  doc.roundedRect(pageWidth / 2 - resultBoxWidth - 10, yPos, resultBoxWidth, resultBoxHeight, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("GRADE", pageWidth / 2 - resultBoxWidth / 2 - 10, yPos + 10, { align: "center" });
  doc.setFontSize(24);
  doc.setFont("helvetica", "bold");
  doc.text(data.grade, pageWidth / 2 - resultBoxWidth / 2 - 10, yPos + 28, { align: "center" });

  // Status Box
  doc.setFillColor(...statusColor);
  doc.roundedRect(pageWidth / 2 + 10, yPos, resultBoxWidth, resultBoxHeight, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("RESULT", pageWidth / 2 + resultBoxWidth / 2 + 10, yPos + 10, { align: "center" });
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(data.passed ? "PASSED" : "FAILED", pageWidth / 2 + resultBoxWidth / 2 + 10, yPos + 28, { align: "center" });

  // Feedback Section (if available)
  if (data.feedback) {
    yPos += resultBoxHeight + 15;
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("EXAMINER'S REMARKS", 20, yPos);
    doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);

    yPos += 10;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    
    const feedbackLines = doc.splitTextToSize(data.feedback, pageWidth - 45);
    doc.text(feedbackLines, 20, yPos);
    yPos += feedbackLines.length * 5;
  }

  // Footer Section
  const footerY = pageHeight - 55;

  // Signature
  if (signatureDataUrl) {
    const sigWidth = 40;
    const sigHeight = 15;
    doc.addImage(signatureDataUrl, "PNG", pageWidth - 60, footerY - 10, sigWidth, sigHeight);
  }
  
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  doc.line(pageWidth - 70, footerY + 10, pageWidth - 20, footerY + 10);
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(template.signature_title, pageWidth - 45, footerY + 16, { align: "center" });
  doc.setFontSize(7);
  doc.text("NCTC", pageWidth - 45, footerY + 21, { align: "center" });

  // Footer text
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text("This is a computer-generated marksheet and is valid without physical signature.", pageWidth / 2, pageHeight - 18, { align: "center" });
  doc.text(`Generated on: ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}`, pageWidth / 2, pageHeight - 13, { align: "center" });

  // Save PDF
  const fileName = `Marksheet_${data.marksheetNumber || data.rollNumber || data.studentName.replace(/\s+/g, "_")}_${data.examTitle.replace(/\s+/g, "_")}.pdf`;
  doc.save(fileName);
};
