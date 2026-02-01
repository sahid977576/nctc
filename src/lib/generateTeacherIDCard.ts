import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";

interface TeacherIDCardData {
  teacherName: string;
  employeeId: string;
  designation?: string;
  email?: string;
  phone?: string;
  photoUrl?: string;
  validFrom?: string;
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
  show_barcode: boolean;
  show_email: boolean;
  show_phone: boolean;
  show_designation: boolean;
  show_validity: boolean;
}

const defaultTemplate: IDCardTemplateSettings = {
  primary_color: "#1e3a5f",
  secondary_color: "#c9a227",
  header_text: "NATIONAL COMPUTER TRAINING CENTER",
  footer_text: "Authorized Faculty Member | nctcon6@gmail.com",
  logo_url: null,
  show_photo: true,
  show_qr_code: true,
  show_barcode: true,
  show_email: true,
  show_phone: true,
  show_designation: true,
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
      return defaultTemplate;
    }

    return {
      primary_color: data.primary_color || defaultTemplate.primary_color,
      secondary_color: data.secondary_color || defaultTemplate.secondary_color,
      header_text: data.header_text || defaultTemplate.header_text,
      footer_text: "Authorized Faculty Member | nctcon6@gmail.com",
      logo_url: data.logo_url || null,
      show_photo: data.show_photo ?? true,
      show_qr_code: data.show_qr_code ?? true,
      show_barcode: true,
      show_email: true,
      show_phone: data.show_phone ?? true,
      show_designation: true,
      show_validity: data.show_validity ?? true,
    };
  } catch (err) {
    console.error("Failed to fetch ID card template settings:", err);
    return defaultTemplate;
  }
};

// Generate barcode pattern (Code 39 style simulation)
const drawBarcode = (
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: [number, number, number]
) => {
  const bars = text.split('').map((char) => {
    const code = char.charCodeAt(0);
    return [
      (code % 2) + 1,
      ((code >> 1) % 2) + 1,
      ((code >> 2) % 2) + 1,
      ((code >> 3) % 2) + 1,
    ];
  }).flat();

  const totalUnits = bars.reduce((a, b) => a + b, 0);
  const unitWidth = width / totalUnits;
  
  let currentX = x;
  bars.forEach((barWidth, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(...color);
      doc.rect(currentX, y, barWidth * unitWidth, height, "F");
    }
    currentX += barWidth * unitWidth;
  });
};

export const generateTeacherIDCard = async (data: TeacherIDCardData) => {
  const template = await getTemplateSettings();
  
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

  // Institution name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(template.header_text, cardWidth / 2, 5, { align: "center" });
  
  doc.setFontSize(10);
  doc.text("FACULTY IDENTITY CARD", cardWidth / 2, 11, { align: "center" });

  // Photo
  const photoX = 5;
  const photoY = 18;
  const photoWidth = 22;
  const photoHeight = 28;

  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(0.5);
  doc.rect(photoX, photoY, photoWidth, photoHeight);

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
      doc.setFillColor(240, 240, 240);
      doc.rect(photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1, "F");
      doc.setTextColor(150, 150, 150);
      doc.setFontSize(6);
      doc.text("PHOTO", photoX + photoWidth / 2, photoY + photoHeight / 2, { align: "center" });
    }
  } else {
    doc.setFillColor(240, 240, 240);
    doc.rect(photoX + 0.5, photoY + 0.5, photoWidth - 1, photoHeight - 1, "F");
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(6);
    doc.text("PHOTO", photoX + photoWidth / 2, photoY + photoHeight / 2, { align: "center" });
  }

  // Teacher details
  const detailsX = 30;
  let detailsY = 19;
  const lineHeight = 4.5;

  // Teacher name
  doc.setTextColor(...primaryRgb);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(data.teacherName.toUpperCase(), detailsX, detailsY);
  detailsY += lineHeight + 1;

  // Details
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);

  // Employee ID
  doc.setFont("helvetica", "bold");
  doc.text("ID:", detailsX, detailsY);
  doc.setFont("helvetica", "normal");
  doc.text(data.employeeId, detailsX + 8, detailsY);
  detailsY += lineHeight;

  // Designation
  if (template.show_designation && data.designation) {
    doc.setFont("helvetica", "bold");
    doc.text("Designation:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.designation, detailsX + 18, detailsY);
    detailsY += lineHeight;
  }

  // Email
  if (template.show_email && data.email) {
    doc.setFont("helvetica", "bold");
    doc.text("Email:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    const emailText = data.email.length > 22 ? data.email.substring(0, 22) + "..." : data.email;
    doc.text(emailText, detailsX + 10, detailsY);
    detailsY += lineHeight;
  }

  // Phone
  if (template.show_phone && data.phone) {
    doc.setFont("helvetica", "bold");
    doc.text("Phone:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.phone, detailsX + 12, detailsY);
    detailsY += lineHeight;
  }

  // Valid dates
  if (template.show_validity && (data.validFrom || data.validUntil)) {
    doc.setFont("helvetica", "bold");
    doc.text("Valid:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(`${data.validFrom || ''} - ${data.validUntil || ''}`, detailsX + 10, detailsY);
  }

  // QR Code
  if (template.show_qr_code) {
    const qrSize = 14;
    const qrX = cardWidth - qrSize - 5;
    const qrY = 18;

    try {
      const verificationUrl = `${window.location.origin}/verify?type=teacher&id=${encodeURIComponent(data.employeeId)}`;
      const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: template.primary_color,
          light: "#FFFFFF",
        },
      });
      doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Barcode
  if (template.show_barcode) {
    const barcodeX = cardWidth - 22;
    const barcodeY = 34;
    const barcodeWidth = 18;
    const barcodeHeight = 8;
    
    drawBarcode(doc, data.employeeId, barcodeX, barcodeY, barcodeWidth, barcodeHeight, primaryRgb);
    
    // Barcode text
    doc.setFontSize(4);
    doc.setTextColor(80, 80, 80);
    doc.text(data.employeeId, barcodeX + barcodeWidth / 2, barcodeY + barcodeHeight + 2, { align: "center" });
  }

  // Footer bar
  doc.setFillColor(...secondaryRgb);
  doc.rect(0, cardHeight - 6, cardWidth, 6, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5);
  doc.text(template.footer_text, cardWidth / 2, cardHeight - 2.5, { align: "center" });

  // Decorative corner accents
  doc.setFillColor(...primaryRgb);
  doc.triangle(0, cardHeight - 6, 0, cardHeight - 12, 6, cardHeight - 6, "F");
  doc.triangle(cardWidth, cardHeight - 6, cardWidth, cardHeight - 12, cardWidth - 6, cardHeight - 6, "F");

  doc.save(`Teacher_ID_Card_${data.employeeId}.pdf`);
};
