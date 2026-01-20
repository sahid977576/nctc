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

// Load image as data URL
const loadImageAsDataUrl = async (url: string): Promise<string> => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.error("Failed to load image:", err);
    return "";
  }
};

// Draw watermark logo in center
const drawWatermark = (doc: jsPDF, logoDataUrl: string, pageWidth: number, pageHeight: number) => {
  if (!logoDataUrl) return;
  
  try {
    const watermarkSize = 80;
    const watermarkX = (pageWidth - watermarkSize) / 2;
    const watermarkY = (pageHeight - watermarkSize) / 2;
    
    // Set low opacity for watermark effect
    doc.setGState(doc.GState({ opacity: 0.08 }));
    doc.addImage(logoDataUrl, "PNG", watermarkX, watermarkY, watermarkSize, watermarkSize);
    doc.setGState(doc.GState({ opacity: 1 }));
  } catch (err) {
    console.error("Failed to add watermark:", err);
  }
};

// Style: Classic (default - cream background with gold accents)
const drawClassicStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  // Cream background
  doc.setFillColor(253, 245, 230);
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
  doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
  doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
  doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
  doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");

  return { bg: [253, 245, 230] as [number, number, number], text: [33, 33, 33] as [number, number, number], muted: [100, 100, 100] as [number, number, number] };
};

// Style: Modern Blue & Gold (like the reference image 2)
const drawModernBlueGoldStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  // Dark blue background
  doc.setFillColor(0, 31, 84);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // White content area
  doc.setFillColor(255, 255, 255);
  doc.rect(25, 20, pageWidth - 50, pageHeight - 40, "F");

  // Gold inner border
  doc.setDrawColor(201, 162, 39);
  doc.setLineWidth(2);
  doc.rect(30, 25, pageWidth - 60, pageHeight - 50);

  // Curved gold accents in corners
  doc.setFillColor(201, 162, 39);
  
  // Top-left accent
  doc.ellipse(25, 20, 30, 20, "F");
  
  // Bottom-right accent
  doc.ellipse(pageWidth - 25, pageHeight - 20, 30, 20, "F");

  // Gradient overlays (purple/blue tones)
  doc.setFillColor(100, 100, 180);
  doc.setGState(doc.GState({ opacity: 0.3 }));
  doc.ellipse(25, pageHeight / 2, 20, 40, "F");
  doc.ellipse(pageWidth - 25, pageHeight / 2, 20, 40, "F");
  doc.setGState(doc.GState({ opacity: 1 }));

  return { bg: [255, 255, 255] as [number, number, number], text: [0, 31, 84] as [number, number, number], muted: [100, 100, 120] as [number, number, number] };
};

// Style: Teal/Turquoise (like reference image 3)
const drawTealStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  const tealColor: [number, number, number] = [0, 172, 193];
  
  // White background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Teal border
  doc.setDrawColor(...tealColor);
  doc.setLineWidth(4);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
  
  // Inner lighter teal border
  doc.setDrawColor(200, 240, 245);
  doc.setLineWidth(2);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Corner decorative circles
  doc.setFillColor(...tealColor);
  doc.circle(15, 15, 5, "F");
  doc.circle(pageWidth - 15, 15, 5, "F");
  doc.circle(15, pageHeight - 15, 5, "F");
  doc.circle(pageWidth - 15, pageHeight - 15, 5, "F");

  // Decorative dots
  doc.setFillColor(...tealColor);
  doc.setGState(doc.GState({ opacity: 0.5 }));
  for (let i = 0; i < 5; i++) {
    doc.circle(pageWidth - 30 - i * 3, 25 + i * 2, 1.5, "F");
  }
  doc.setGState(doc.GState({ opacity: 1 }));

  return { bg: [255, 255, 255] as [number, number, number], text: [0, 150, 170] as [number, number, number], muted: [100, 100, 100] as [number, number, number] };
};

// Style: Formal Gray (like reference image 1)
const drawFormalGrayStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  const darkGray: [number, number, number] = [70, 80, 90];
  const lightGray: [number, number, number] = [200, 205, 215];
  
  // Light blue-gray background
  doc.setFillColor(220, 230, 240);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // White content area with gray border pattern
  doc.setFillColor(250, 248, 245);
  doc.rect(15, 15, pageWidth - 30, pageHeight - 30, "F");

  // Decorative border pattern (ornate frame style)
  doc.setDrawColor(...darkGray);
  doc.setLineWidth(2);
  doc.rect(20, 20, pageWidth - 40, pageHeight - 40);
  
  // Inner border
  doc.setLineWidth(0.5);
  doc.rect(25, 25, pageWidth - 50, pageHeight - 50);

  // Corner ornaments
  const drawCornerOrnament = (x: number, y: number, flipX: number, flipY: number) => {
    doc.setDrawColor(...darkGray);
    doc.setLineWidth(0.5);
    doc.line(x, y, x + 15 * flipX, y);
    doc.line(x, y, x, y + 15 * flipY);
    doc.line(x + 5 * flipX, y + 5 * flipY, x + 10 * flipX, y + 5 * flipY);
    doc.line(x + 5 * flipX, y + 5 * flipY, x + 5 * flipX, y + 10 * flipY);
  };

  drawCornerOrnament(25, 25, 1, 1);
  drawCornerOrnament(pageWidth - 25, 25, -1, 1);
  drawCornerOrnament(25, pageHeight - 25, 1, -1);
  drawCornerOrnament(pageWidth - 25, pageHeight - 25, -1, -1);

  return { bg: [250, 248, 245] as [number, number, number], text: [50, 60, 70] as [number, number, number], muted: [100, 110, 120] as [number, number, number] };
};

// Style: Elegant Dark (dark background with light text)
const drawElegantStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  // Dark blue background
  doc.setFillColor(30, 58, 95);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Decorative gold border
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(3);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setLineWidth(1);
  doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

  // Corner decorations
  const cornerSize = 20;
  doc.setFillColor(...secondaryRgb);
  doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
  doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
  doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
  doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");

  return { bg: [30, 58, 95] as [number, number, number], text: [255, 255, 255] as [number, number, number], muted: [180, 180, 200] as [number, number, number] };
};

// Style: Minimal (clean white with subtle accents)
const drawMinimalStyle = (
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
) => {
  // Pure white background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Simple thin border
  doc.setDrawColor(...primaryRgb);
  doc.setLineWidth(1);
  doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

  // Accent line at top
  doc.setFillColor(...secondaryRgb);
  doc.rect(15, 15, pageWidth - 30, 3, "F");

  return { bg: [255, 255, 255] as [number, number, number], text: [33, 33, 33] as [number, number, number], muted: [120, 120, 120] as [number, number, number] };
};

export const generateCertificatePDF = async (data: CertificateData) => {
  // Fetch template settings
  const template = await getTemplateSettings();
  const primaryRgb = hexToRgb(template.primary_color);
  const secondaryRgb = hexToRgb(template.secondary_color);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Apply background style
  let colors: { bg: [number, number, number]; text: [number, number, number]; muted: [number, number, number] };
  
  switch (template.background_style) {
    case "modern_blue_gold":
      colors = drawModernBlueGoldStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
    case "teal":
      colors = drawTealStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
    case "formal_gray":
      colors = drawFormalGrayStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
    case "elegant":
      colors = drawElegantStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
    case "minimal":
      colors = drawMinimalStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
    case "classic":
    default:
      colors = drawClassicStyle(doc, pageWidth, pageHeight, primaryRgb, secondaryRgb);
      break;
  }

  // Load and add watermark logo if available
  let logoDataUrl = "";
  if (template.logo_url) {
    logoDataUrl = await loadImageAsDataUrl(template.logo_url);
    drawWatermark(doc, logoDataUrl, pageWidth, pageHeight);
  }

  // Generate QR code
  let qrCodeDataUrl = "";
  if (template.show_qr_code) {
    const verificationUrl = `${window.location.origin}/verify-certificate?cert=${encodeURIComponent(data.certificateNumber)}`;
    try {
      qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: template.background_style === "elegant" ? "#c9a227" : template.primary_color,
          light: template.background_style === "elegant" ? "#1e3a5f" : "#FFFFFF",
        },
      });
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Load signature image
  let signatureDataUrl = "";
  if (template.signature_image_url) {
    signatureDataUrl = await loadImageAsDataUrl(template.signature_image_url);
  }

  // Logo in top left (visible logo, not watermark)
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
  doc.setTextColor(...colors.text);
  doc.setFontSize(14);
  doc.setFont(template.font_family, "normal");
  doc.text(template.header_text.toUpperCase(), pageWidth / 2, 35, { align: "center" });

  // Certificate title
  const titleColor: [number, number, number] = template.background_style === "teal" ? [0, 150, 170] : secondaryRgb;
  doc.setTextColor(...titleColor);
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

  // Student name (script-like appearance for formal look)
  doc.setTextColor(...colors.text);
  doc.setFontSize(28);
  doc.setFont(template.font_family, "bolditalic");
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

  // Footer section
  const footerY = pageHeight - 40;

  // Certificate number
  doc.setTextColor(...colors.muted);
  doc.setFontSize(9);
  doc.text(`Certificate No: ${data.certificateNumber}`, pageWidth / 2, footerY + 20, { align: "center" });

  // Signature lines
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  
  // Left signature
  if (signatureDataUrl) {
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
  doc.setTextColor(...colors.muted);
  doc.text(template.signature_title, 80, footerY + 6, { align: "center" });
  doc.setFontSize(8);
  doc.text("NCTC", 80, footerY + 11, { align: "center" });

  // Right signature  
  doc.line(pageWidth - 110, footerY, pageWidth - 50, footerY);
  doc.text("Course Instructor", pageWidth - 80, footerY + 6, { align: "center" });

  // QR Code
  if (qrCodeDataUrl && template.show_qr_code) {
    const qrSize = 25;
    const qrX = pageWidth - 45;
    const qrY = pageHeight - 50;
    
    doc.setFillColor(...colors.bg);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "F");
    doc.setDrawColor(...secondaryRgb);
    doc.setLineWidth(0.5);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "S");
    
    doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    
    doc.setFontSize(5);
    doc.setTextColor(...colors.muted);
    doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 4, { align: "center" });
  }

  // Footer text
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text(template.footer_text, pageWidth / 2, pageHeight - 15, { align: "center" });

  // Save the PDF
  doc.save(`Certificate_${data.certificateNumber}.pdf`);
};
