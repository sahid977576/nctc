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
  footer_text: "If found, return to NCTC | nctcon6@gmail.com",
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

const loadImageAsDataUrl = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const drawIDCard = async (
  doc: jsPDF,
  data: StudentIDCardData,
  offsetX: number,
  offsetY: number,
  cardWidth: number,
  cardHeight: number,
  template: IDCardTemplateSettings
) => {
  const primaryRgb = hexToRgb(template.primary_color);
  const secondaryRgb = hexToRgb(template.secondary_color);

  // Card border
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.rect(offsetX, offsetY, cardWidth, cardHeight);

  // Background
  doc.setFillColor(255, 255, 255);
  doc.rect(offsetX, offsetY, cardWidth, cardHeight, "F");

  // Header bar
  doc.setFillColor(...primaryRgb);
  doc.rect(offsetX, offsetY, cardWidth, 14, "F");

  // Institution name from template
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(template.header_text, offsetX + cardWidth / 2, offsetY + 5, { align: "center" });
  
  doc.setFontSize(10);
  doc.text("STUDENT IDENTITY CARD", offsetX + cardWidth / 2, offsetY + 11, { align: "center" });

  // Photo
  const photoX = offsetX + 5;
  const photoY = offsetY + 18;
  const photoWidth = 22;
  const photoHeight = 28;

  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(0.5);
  doc.rect(photoX, photoY, photoWidth, photoHeight);

  if (template.show_photo && data.photoUrl) {
    const photoDataUrl = await loadImageAsDataUrl(data.photoUrl);
    if (photoDataUrl) {
      try {
        doc.addImage(photoDataUrl, "JPEG", photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1);
      } catch {
        drawPhotoPlaceholder(doc, photoX, photoY, photoWidth, photoHeight);
      }
    } else {
      drawPhotoPlaceholder(doc, photoX, photoY, photoWidth, photoHeight);
    }
  } else {
    drawPhotoPlaceholder(doc, photoX, photoY, photoWidth, photoHeight);
  }

  // Student details
  const detailsX = offsetX + 30;
  let detailsY = offsetY + 19;
  const lineHeight = 5;

  // Student name
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  const displayName = data.studentName.length > 22 ? data.studentName.substring(0, 22) + "..." : data.studentName;
  doc.text(displayName.toUpperCase(), detailsX, detailsY);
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
    const courseText = data.courseName.length > 18 ? data.courseName.substring(0, 18) + "..." : data.courseName;
    doc.text(courseText, detailsX + 14, detailsY);
    detailsY += lineHeight;
  }

  // Valid Until
  if (template.show_validity && data.validUntil) {
    doc.setFont("helvetica", "bold");
    doc.text("Valid:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.validUntil, detailsX + 12, detailsY);
  }

  // QR Code
  if (template.show_qr_code) {
    const qrSize = 18;
    const qrX = offsetX + cardWidth - qrSize - 5;
    const qrY = offsetY + 18;

    try {
      const verificationUrl = `${window.location.origin}/verify?tab=student&roll=${encodeURIComponent(data.rollNumber)}`;
      const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: { dark: template.primary_color, light: "#FFFFFF" },
      });
      doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
      
      doc.setFontSize(4);
      doc.setTextColor(100, 100, 100);
      doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 2.5, { align: "center" });
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Footer bar
  doc.setFillColor(...secondaryRgb);
  doc.rect(offsetX, offsetY + cardHeight - 6, cardWidth, 6, "F");

  // Footer text from template
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5);
  doc.text(template.footer_text, offsetX + cardWidth / 2, offsetY + cardHeight - 2.5, { align: "center" });

  // Corner accents
  doc.setFillColor(...primaryRgb);
  doc.triangle(
    offsetX, offsetY + cardHeight - 6,
    offsetX, offsetY + cardHeight - 12,
    offsetX + 6, offsetY + cardHeight - 6,
    "F"
  );
  doc.triangle(
    offsetX + cardWidth, offsetY + cardHeight - 6,
    offsetX + cardWidth, offsetY + cardHeight - 12,
    offsetX + cardWidth - 6, offsetY + cardHeight - 6,
    "F"
  );
};

const drawPhotoPlaceholder = (
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  doc.setFillColor(240, 240, 240);
  doc.rect(x + 0.5, y + 0.5, width - 1, height - 1, "F");
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(6);
  doc.text("PHOTO", x + width / 2, y + height / 2, { align: "center" });
};

export const generateBatchIDCards = async (
  students: StudentIDCardData[],
  onProgress?: (current: number, total: number) => void
): Promise<void> => {
  if (students.length === 0) return;

  // Fetch template settings from database
  const template = await getTemplateSettings();

  // A4 paper dimensions in mm
  const pageWidth = 210;
  const pageHeight = 297;
  
  // Card dimensions (credit card size)
  const cardWidth = 90;
  const cardHeight = 55;
  
  // Layout: 2 columns x 4 rows = 8 cards per page
  const cols = 2;
  const rows = 4;
  const cardsPerPage = cols * rows;
  
  // Margins and gaps
  const marginX = (pageWidth - cols * cardWidth) / 2;
  const marginY = 15;
  const gapX = 5;
  const gapY = 8;
  
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  let cardIndex = 0;
  const totalCards = students.length;

  for (let i = 0; i < students.length; i++) {
    const student = students[i];
    const positionOnPage = cardIndex % cardsPerPage;
    
    // Add new page if needed (except for first card)
    if (positionOnPage === 0 && cardIndex > 0) {
      doc.addPage();
    }

    // Calculate position
    const col = positionOnPage % cols;
    const row = Math.floor(positionOnPage / cols);
    
    const offsetX = marginX + col * (cardWidth + gapX);
    const offsetY = marginY + row * (cardHeight + gapY);

    await drawIDCard(doc, student, offsetX, offsetY, cardWidth, cardHeight, template);
    
    cardIndex++;
    onProgress?.(cardIndex, totalCards);
  }

  // Add page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Page ${i} of ${totalPages} | Generated on ${new Date().toLocaleDateString()}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: "center" }
    );
  }

  const timestamp = new Date().toISOString().split("T")[0];
  doc.save(`NCTC_ID_Cards_Batch_${timestamp}.pdf`);
};
