import { jsPDF } from "jspdf";
import { format } from "date-fns";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";

interface CertificateData {
  studentName: string;
  courseName: string;
  courseDescription?: string;
  courseDuration?: number;
  certificateNumber: string;
  issueDate: string;
  grade?: string | null;
  finalScore?: number | null;
  rollNumber?: string;
  registrationNumber?: string;
}

interface TemplateSettings {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  font_family: string;
  header_text: string;
  subheader_text: string;
  footer_text: string;
  signature_title: string;
  show_qr_code: boolean;
  show_grade: boolean;
  show_score: boolean;
  background_style: string;
  logo_url: string | null;
  signature_image_url: string | null;
}

const defaultTemplate: TemplateSettings = {
  primary_color: "#1e3a5f",
  secondary_color: "#c9a227",
  accent_color: "#2d5a87",
  font_family: "helvetica",
  header_text: "NATIONAL COMPUTER TRAINING CENTER",
  subheader_text: "OF COMPLETION",
  footer_text: "This certificate can be verified online | Digitally issued and verified",
  signature_title: "Director",
  show_qr_code: true,
  show_grade: true,
  show_score: true,
  background_style: "classic",
  logo_url: null,
  signature_image_url: null,
};

// Convert hex color to RGB array
const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};

// Fetch template settings from database
const getTemplateSettings = async (): Promise<TemplateSettings> => {
  try {
    const { data, error } = await supabase
      .from("certificate_templates")
      .select("*")
      .eq("is_default", true)
      .single();

    if (error || !data) {
      return defaultTemplate;
    }

    return {
      primary_color: data.primary_color || defaultTemplate.primary_color,
      secondary_color: data.secondary_color || defaultTemplate.secondary_color,
      accent_color: data.accent_color || defaultTemplate.accent_color,
      font_family: (data.font_family || "helvetica").toLowerCase(),
      header_text: data.header_text || defaultTemplate.header_text,
      subheader_text: data.subheader_text || defaultTemplate.subheader_text,
      footer_text: data.footer_text || defaultTemplate.footer_text,
      signature_title: data.signature_title || defaultTemplate.signature_title,
      show_qr_code: data.show_qr_code ?? true,
      show_grade: data.show_grade ?? true,
      show_score: data.show_score ?? true,
      background_style: data.background_style || "classic",
      logo_url: data.logo_url || null,
      signature_image_url: data.signature_image_url || null,
    };
  } catch (err) {
    console.error("Failed to fetch template settings:", err);
    return defaultTemplate;
  }
};

// Get background colors based on style
const getBackgroundColors = (style: string): { bg: [number, number, number]; text: [number, number, number]; muted: [number, number, number] } => {
  switch (style) {
    case "modern":
      return { bg: [255, 255, 255], text: [33, 33, 33], muted: [100, 100, 100] };
    case "elegant":
      return { bg: [30, 58, 95], text: [255, 255, 255], muted: [180, 180, 200] };
    case "minimal":
      return { bg: [255, 255, 255], text: [33, 33, 33], muted: [120, 120, 120] };
    case "classic":
    default:
      return { bg: [253, 245, 230], text: [33, 33, 33], muted: [100, 100, 100] };
  }
};

export const generateCertificatePDF = async (data: CertificateData) => {
  // Fetch template settings
  const template = await getTemplateSettings();
  const colors = getBackgroundColors(template.background_style);
  const primaryRgb = hexToRgb(template.primary_color);
  const secondaryRgb = hexToRgb(template.secondary_color);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Generate QR code
  let qrCodeDataUrl = "";
  if (template.show_qr_code) {
    const verificationUrl = `${window.location.origin}/verify-certificate?cert=${encodeURIComponent(data.certificateNumber)}`;
    try {
      qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: template.primary_color,
          light: template.background_style === "elegant" ? "#1e3a5f" : "#FDF5E6",
        },
      });
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Load logo image if URL exists
  let logoDataUrl = "";
  if (template.logo_url) {
    try {
      const response = await fetch(template.logo_url);
      const blob = await response.blob();
      logoDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.error("Failed to load logo:", err);
    }
  }

  // Load signature image if URL exists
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
  doc.setFillColor(...colors.bg);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Decorative border
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(3);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setLineWidth(1);
  doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

  // Corner decorations
  const cornerSize = 20;
  doc.setFillColor(...secondaryRgb);
  // Top left
  doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
  // Top right
  doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
  // Bottom left
  doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
  // Bottom right
  doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");

  // Logo in top left
  if (logoDataUrl) {
    const logoSize = 20;
    const logoX = 25;
    const logoY = 20;
    try {
      doc.addImage(logoDataUrl, "PNG", logoX, logoY, logoSize, logoSize);
    } catch (err) {
      console.error("Failed to add logo to PDF:", err);
    }
  }

  // Header text
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(14);
  doc.setFont(template.font_family, "normal");
  doc.text(template.header_text.toUpperCase(), pageWidth / 2, 35, { align: "center" });

  // Certificate title
  doc.setTextColor(...secondaryRgb);
  doc.setFontSize(36);
  doc.setFont(template.font_family, "bold");
  doc.text("CERTIFICATE", pageWidth / 2, 52, { align: "center" });

  doc.setFontSize(18);
  doc.setFont(template.font_family, "normal");
  doc.text(template.subheader_text.toUpperCase(), pageWidth / 2, 62, { align: "center" });

  // Decorative line
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(0.5);
  doc.line(pageWidth / 2 - 60, 68, pageWidth / 2 + 60, 68);

  // This is to certify text
  doc.setTextColor(...colors.muted);
  doc.setFontSize(12);
  doc.text("This is to certify that", pageWidth / 2, 82, { align: "center" });

  // Student name
  doc.setTextColor(...colors.text);
  doc.setFontSize(28);
  doc.setFont(template.font_family, "bold");
  doc.text(data.studentName, pageWidth / 2, 95, { align: "center" });

  // Decorative line under name
  doc.setDrawColor(...secondaryRgb);
  doc.line(pageWidth / 2 - 50, 100, pageWidth / 2 + 50, 100);

  // Roll number and registration number
  if (data.rollNumber || data.registrationNumber) {
    doc.setTextColor(...colors.muted);
    doc.setFontSize(10);
    doc.setFont(template.font_family, "normal");
    
    const identifiers: string[] = [];
    if (data.rollNumber) identifiers.push(`Roll No: ${data.rollNumber}`);
    if (data.registrationNumber) identifiers.push(`Reg. No: ${data.registrationNumber}`);
    
    doc.text(identifiers.join("  |  "), pageWidth / 2, 108, { align: "center" });
  }

  // Has successfully completed text
  doc.setTextColor(...colors.muted);
  doc.setFontSize(12);
  doc.text("has successfully completed the course", pageWidth / 2, 118, { align: "center" });

  // Course name
  doc.setTextColor(...colors.text);
  doc.setFontSize(22);
  doc.setFont(template.font_family, "bold");
  doc.text(data.courseName, pageWidth / 2, 130, { align: "center" });

  // Course duration
  if (data.courseDuration) {
    doc.setTextColor(...colors.muted);
    doc.setFontSize(10);
    doc.setFont(template.font_family, "normal");
    doc.text(`Duration: ${data.courseDuration} months`, pageWidth / 2, 138, { align: "center" });
  }

  // Grade and score section
  let yPos = 150;
  const showGrade = template.show_grade && data.grade;
  const showScore = template.show_score && data.finalScore;
  
  if (showGrade || showScore) {
    doc.setFontSize(12);
    let gradeText = "";
    if (showGrade && showScore) {
      gradeText = `Grade: ${data.grade} | Final Score: ${data.finalScore!.toFixed(1)}%`;
    } else if (showGrade) {
      gradeText = `Grade: ${data.grade}`;
    } else if (showScore) {
      gradeText = `Final Score: ${data.finalScore!.toFixed(1)}%`;
    }
    doc.setTextColor(...secondaryRgb);
    doc.setFont(template.font_family, "bold");
    doc.text(gradeText, pageWidth / 2, yPos, { align: "center" });
    yPos += 10;
  }

  // Issue date
  doc.setTextColor(...colors.muted);
  doc.setFontSize(11);
  doc.setFont(template.font_family, "normal");
  doc.text(`Issued on ${format(new Date(data.issueDate), "MMMM d, yyyy")}`, pageWidth / 2, yPos + 5, { align: "center" });

  // Footer section - Certificate number and signature lines
  const footerY = pageHeight - 40;

  // Certificate number
  doc.setTextColor(...colors.muted);
  doc.setFontSize(9);
  doc.text(`Certificate No: ${data.certificateNumber}`, pageWidth / 2, footerY + 20, { align: "center" });

  // Signature lines
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  
  // Left signature with optional signature image
  if (signatureDataUrl) {
    // Add signature image above the line
    const sigWidth = 40;
    const sigHeight = 15;
    const sigX = 80 - sigWidth / 2;
    const sigY = footerY - sigHeight - 2;
    try {
      doc.addImage(signatureDataUrl, "PNG", sigX, sigY, sigWidth, sigHeight);
    } catch (err) {
      console.error("Failed to add signature to PDF:", err);
    }
  }
  doc.line(50, footerY, 110, footerY);
  doc.setFontSize(10);
  doc.text(template.signature_title, 80, footerY + 6, { align: "center" });
  doc.setFontSize(8);
  doc.text("NCTC", 80, footerY + 11, { align: "center" });

  // Right signature  
  doc.line(pageWidth - 110, footerY, pageWidth - 50, footerY);
  doc.text("Course Instructor", pageWidth - 80, footerY + 6, { align: "center" });

  // QR Code in bottom right corner
  if (qrCodeDataUrl && template.show_qr_code) {
    const qrSize = 25;
    const qrX = pageWidth - 45;
    const qrY = pageHeight - 50;
    
    // QR code background
    doc.setFillColor(...colors.bg);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "F");
    doc.setDrawColor(...secondaryRgb);
    doc.setLineWidth(0.5);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "S");
    
    // Add QR code image
    doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    
    // Label under QR code
    doc.setFontSize(5);
    doc.setTextColor(...primaryRgb);
    doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 4, { align: "center" });
  }

  // Verification text
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text(template.footer_text, pageWidth / 2, pageHeight - 15, { align: "center" });

  // Save the PDF
  doc.save(`Certificate_${data.certificateNumber}.pdf`);
};
