import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";

interface StudentIDCardData {
  studentName: string;
  rollNumber: string;
  registrationNumber?: string;
  email?: string;
  phone?: string;
  courseName?: string;
  photoUrl?: string;
  validUntil?: string;
}

interface IDCardTemplateSettings {
  primary_color: string;
  secondary_color: string;
  header_text: string;
  footer_text: string;
  logo_url: string | null;
  show_photo: boolean;
  show_qr_code: boolean;
  show_course: boolean;
  show_validity: boolean;
}

const defaultTemplate: IDCardTemplateSettings = {
  primary_color: "#1e3a5f",
  secondary_color: "#c9a227",
  header_text: "NATIONAL COMPUTER TRAINING CENTER",
  footer_text: "If found, please return to NCTC | Contact: nctcon6@gmail.com",
  logo_url: null,
  show_photo: true,
  show_qr_code: true,
  show_course: true,
  show_validity: true,
};

const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};

const getTemplateSettings = async (): Promise<IDCardTemplateSettings> => {
  try {
    const { data, error } = await supabase
      .from("id_card_templates")
      .select("*")
      .eq("is_default", true)
      .single();

    if (error || !data) {
      console.log("No template found, using defaults");
      return defaultTemplate;
    }

    return {
      primary_color: data.primary_color || defaultTemplate.primary_color,
      secondary_color: data.secondary_color || defaultTemplate.secondary_color,
      header_text: data.header_text || defaultTemplate.header_text,
      footer_text: data.footer_text || defaultTemplate.footer_text,
      logo_url: data.logo_url || null,
      show_photo: data.show_photo ?? true,
      show_qr_code: data.show_qr_code ?? true,
      show_course: data.show_course ?? true,
      show_validity: data.show_validity ?? true,
    };
  } catch (err) {
    console.error("Failed to fetch ID card template settings:", err);
    return defaultTemplate;
  }
};

export const generateStudentIDCard = async (data: StudentIDCardData) => {
  // Fetch template settings from database
  const template = await getTemplateSettings();
  
  // ID Card dimensions (credit card size: 85.6mm x 53.98mm, we'll use slightly larger)
  const cardWidth = 90;
  const cardHeight = 55;
  
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [cardWidth, cardHeight],
  });

  const primaryRgb = hexToRgb(template.primary_color);
  const secondaryRgb = hexToRgb(template.secondary_color);

  // Background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, cardWidth, cardHeight, "F");

  // Header bar
  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, cardWidth, 14, "F");

  // Institution name from template
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(template.header_text, cardWidth / 2, 5, { align: "center" });
  
  doc.setFontSize(10);
  doc.text("STUDENT IDENTITY CARD", cardWidth / 2, 11, { align: "center" });

  // Photo placeholder/actual photo
  const photoX = 5;
  const photoY = 18;
  const photoWidth = 22;
  const photoHeight = 28;

  // Photo border
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(0.5);
  doc.rect(photoX, photoY, photoWidth, photoHeight);

  // Try to load and add photo
  if (template.show_photo && data.photoUrl) {
    try {
      const response = await fetch(data.photoUrl);
      const blob = await response.blob();
      const photoDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      doc.addImage(photoDataUrl, "JPEG", photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1);
    } catch (err) {
      // Add placeholder text if photo fails to load
      doc.setFillColor(240, 240, 240);
      doc.rect(photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1, "F");
      doc.setTextColor(150, 150, 150);
      doc.setFontSize(6);
      doc.text("PHOTO", photoX + photoWidth / 2, photoY + photoHeight / 2, { align: "center" });
    }
  } else {
    // Placeholder
    doc.setFillColor(240, 240, 240);
    doc.rect(photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1, "F");
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(6);
    doc.text("PHOTO", photoX + photoWidth / 2, photoY + photoHeight / 2, { align: "center" });
  }

  // Student details
  const detailsX = 30;
  let detailsY = 19;
  const lineHeight = 5;

  // Student name
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(data.studentName.toUpperCase(), detailsX, detailsY);
  detailsY += lineHeight + 1;

  // Details
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);

  // Roll Number
  doc.setFont("helvetica", "bold");
  doc.text("Roll No:", detailsX, detailsY);
  doc.setFont("helvetica", "normal");
  doc.text(data.rollNumber, detailsX + 14, detailsY);
  detailsY += lineHeight;

  // Registration Number
  if (data.registrationNumber) {
    doc.setFont("helvetica", "bold");
    doc.text("Reg No:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.registrationNumber, detailsX + 14, detailsY);
    detailsY += lineHeight;
  }

  // Course
  if (template.show_course && data.courseName) {
    doc.setFont("helvetica", "bold");
    doc.text("Course:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    const courseText = data.courseName.length > 20 ? data.courseName.substring(0, 20) + "..." : data.courseName;
    doc.text(courseText, detailsX + 14, detailsY);
    detailsY += lineHeight;
  }

  // Valid Until
  if (template.show_validity && data.validUntil) {
    doc.setFont("helvetica", "bold");
    doc.text("Valid Until:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.validUntil, detailsX + 18, detailsY);
  }

  // QR Code for verification
  if (template.show_qr_code) {
    const qrSize = 18;
    const qrX = cardWidth - qrSize - 5;
    const qrY = 18;

    try {
      const verificationUrl = `${window.location.origin}/verify-student?roll=${encodeURIComponent(data.rollNumber)}`;
      const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: template.primary_color,
          light: "#FFFFFF",
        },
      });
      doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
      
      // QR label
      doc.setFontSize(4);
      doc.setTextColor(100, 100, 100);
      doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 2.5, { align: "center" });
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Footer bar
  doc.setFillColor(...secondaryRgb);
  doc.rect(0, cardHeight - 6, cardWidth, 6, "F");

  // Footer text from template
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5);
  doc.text(template.footer_text, cardWidth / 2, cardHeight - 2.5, { align: "center" });

  // Decorative corner accents
  doc.setFillColor(...primaryRgb);
  doc.triangle(0, cardHeight - 6, 0, cardHeight - 12, 6, cardHeight - 6, "F");
  doc.triangle(cardWidth, cardHeight - 6, cardWidth, cardHeight - 12, cardWidth - 6, cardHeight - 6, "F");

  // Save the PDF
  doc.save(`ID_Card_${data.rollNumber}.pdf`);
};
