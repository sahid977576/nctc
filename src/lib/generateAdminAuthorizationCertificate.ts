import { jsPDF } from "jspdf";
import { format } from "date-fns";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";

interface AdminCertificateData {
  adminName: string;
  adminId: string;
  designation?: string;
  photoUrl?: string;
  dateOfJoining?: string;
  issueDate: string;
  certificateNumber: string;
}

interface TemplateSettings {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  font_family: string;
  header_text: string;
  footer_text: string;
  signature_title: string;
  show_qr_code: boolean;
  background_style: string;
  logo_url: string | null;
  signature_image_url: string | null;
}

const defaultTemplate: TemplateSettings = {
  primary_color: "#7c3aed",
  secondary_color: "#f59e0b",
  accent_color: "#6366f1",
  font_family: "helvetica",
  header_text: "NATIONAL COMPUTER TRAINING CENTER",
  footer_text: "This certificate can be verified online | Digitally issued and verified",
  signature_title: "Director",
  show_qr_code: true,
  background_style: "classic",
  logo_url: null,
  signature_image_url: null,
};

const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};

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
      primary_color: "#7c3aed",
      secondary_color: "#f59e0b",
      accent_color: "#6366f1",
      font_family: (data.font_family || "helvetica").toLowerCase(),
      header_text: data.header_text || defaultTemplate.header_text,
      footer_text: data.footer_text || defaultTemplate.footer_text,
      signature_title: data.signature_title || defaultTemplate.signature_title,
      show_qr_code: data.show_qr_code ?? true,
      background_style: data.background_style || "classic",
      logo_url: data.logo_url || null,
      signature_image_url: data.signature_image_url || null,
    };
  } catch (err) {
    console.error("Failed to fetch template settings:", err);
    return defaultTemplate;
  }
};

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

export const generateAdminAuthorizationCertificate = async (
  data: AdminCertificateData,
  style: "classic" | "modern" | "elegant" | "formal" = "classic"
) => {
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

  // Background based on style
  if (style === "classic" || style === "formal") {
    doc.setFillColor(253, 245, 230);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    doc.setDrawColor(...secondaryRgb);
    doc.setLineWidth(3);
    doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
    doc.setLineWidth(1);
    doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

    const cornerSize = 20;
    doc.setFillColor(...secondaryRgb);
    doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
    doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
    doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
    doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");
  } else if (style === "modern") {
    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    doc.setFillColor(255, 255, 255);
    doc.rect(25, 20, pageWidth - 50, pageHeight - 40, "F");

    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(2);
    doc.rect(30, 25, pageWidth - 60, pageHeight - 50);

    doc.setFillColor(245, 158, 11);
    doc.ellipse(25, 20, 30, 20, "F");
    doc.ellipse(pageWidth - 25, pageHeight - 20, 30, 20, "F");
  } else if (style === "elegant") {
    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    doc.setDrawColor(...secondaryRgb);
    doc.setLineWidth(3);
    doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
    doc.setLineWidth(1);
    doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

    const cornerSize = 20;
    doc.setFillColor(...secondaryRgb);
    doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
    doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
    doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
    doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");
  }

  const textColor: [number, number, number] = style === "elegant" ? [255, 255, 255] : [33, 33, 33];
  const mutedColor: [number, number, number] = style === "elegant" ? [180, 180, 200] : [100, 100, 100];

  // Logo and watermark
  let logoDataUrl = "";
  if (template.logo_url) {
    logoDataUrl = await loadImageAsDataUrl(template.logo_url);
    if (logoDataUrl) {
      try {
        const watermarkSize = 80;
        doc.setGState(doc.GState({ opacity: 0.08 }));
        doc.addImage(logoDataUrl, "PNG", (pageWidth - watermarkSize) / 2, (pageHeight - watermarkSize) / 2, watermarkSize, watermarkSize);
        doc.setGState(doc.GState({ opacity: 1 }));

        doc.addImage(logoDataUrl, "PNG", 25, 20, 20, 20);
      } catch (err) {
        console.error("Failed to add logo:", err);
      }
    }
  }

  // Header
  doc.setTextColor(...textColor);
  doc.setFontSize(14);
  doc.setFont(template.font_family, "normal");
  doc.text(template.header_text.toUpperCase(), pageWidth / 2, 35, { align: "center" });

  // Certificate title
  doc.setTextColor(...secondaryRgb);
  doc.setFontSize(32);
  doc.setFont(template.font_family, "bold");
  doc.text("AUTHORIZATION CERTIFICATE", pageWidth / 2, 52, { align: "center" });

  doc.setFontSize(16);
  doc.setFont(template.font_family, "normal");
  doc.text("ADMINISTRATOR", pageWidth / 2, 62, { align: "center" });

  // Decorative line
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(0.5);
  doc.line(pageWidth / 2 - 60, 68, pageWidth / 2 + 60, 68);

  // Admin photo
  if (data.photoUrl) {
    try {
      const photoDataUrl = await loadImageAsDataUrl(data.photoUrl);
      if (photoDataUrl) {
        const photoX = pageWidth - 60;
        const photoY = 75;
        const photoWidth = 30;
        const photoHeight = 40;
        
        doc.setDrawColor(...secondaryRgb);
        doc.setLineWidth(1);
        doc.rect(photoX - 1, photoY - 1, photoWidth + 2, photoHeight + 2);
        
        doc.addImage(photoDataUrl, "JPEG", photoX, photoY, photoWidth, photoHeight);
      }
    } catch (err) {
      console.error("Failed to add admin photo:", err);
    }
  }

  // This is to certify text
  doc.setTextColor(...mutedColor);
  doc.setFontSize(12);
  doc.text("This is to certify that", pageWidth / 2 - 20, 80, { align: "center" });

  // Admin name
  doc.setTextColor(...textColor);
  doc.setFontSize(26);
  doc.setFont(template.font_family, "bolditalic");
  doc.text(data.adminName, pageWidth / 2 - 20, 93, { align: "center" });

  // Line under name
  doc.setDrawColor(...secondaryRgb);
  doc.line(pageWidth / 2 - 70, 98, pageWidth / 2 + 30, 98);

  // Admin ID and Designation
  doc.setTextColor(...mutedColor);
  doc.setFontSize(10);
  doc.setFont(template.font_family, "normal");
  doc.text(`Admin ID: ${data.adminId}`, pageWidth / 2 - 20, 106, { align: "center" });
  
  if (data.designation) {
    doc.text(`Designation: ${data.designation}`, pageWidth / 2 - 20, 112, { align: "center" });
  }

  // Authorization text
  doc.setTextColor(...textColor);
  doc.setFontSize(12);
  let yPos = 122;
  doc.text("is hereby authorized to serve as an Administrator at the", pageWidth / 2 - 20, yPos, { align: "center" });
  yPos += 7;
  doc.setFont(template.font_family, "bold");
  doc.text("National Computer Training Center (NCTC)", pageWidth / 2 - 20, yPos, { align: "center" });

  yPos += 12;
  doc.setFont(template.font_family, "normal");
  doc.setFontSize(11);
  doc.text("with full administrative privileges and responsibilities", pageWidth / 2 - 20, yPos, { align: "center" });

  // Certificate number and dates
  yPos = pageHeight - 55;
  doc.setFontSize(9);
  doc.setTextColor(...mutedColor);
  doc.text(`Certificate No: ${data.certificateNumber}`, 30, yPos);
  doc.text(`Issue Date: ${format(new Date(data.issueDate), "dd MMMM yyyy")}`, 30, yPos + 5);
  if (data.dateOfJoining) {
    doc.text(`Date of Joining: ${format(new Date(data.dateOfJoining), "dd MMMM yyyy")}`, 30, yPos + 10);
  }

  // QR Code
  if (template.show_qr_code) {
    try {
      const verificationUrl = `${window.location.origin}/verify-admin?id=${encodeURIComponent(data.adminId)}`;
      const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: style === "elegant" ? "#f59e0b" : template.primary_color,
          light: style === "elegant" ? "#7c3aed" : "#FFFFFF",
        },
      });
      doc.addImage(qrCodeDataUrl, "PNG", 30, yPos - 25, 20, 20);
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  // Barcode
  const barcodeX = 55;
  const barcodeY = yPos - 20;
  drawBarcode(doc, data.certificateNumber, barcodeX, barcodeY, 40, 10, primaryRgb);
  doc.setFontSize(6);
  doc.text(data.certificateNumber, barcodeX + 20, barcodeY + 13, { align: "center" });

  // Signature
  const sigX = pageWidth - 70;
  const sigY = pageHeight - 50;

  if (template.signature_image_url) {
    try {
      const sigDataUrl = await loadImageAsDataUrl(template.signature_image_url);
      if (sigDataUrl) {
        doc.addImage(sigDataUrl, "PNG", sigX, sigY - 15, 40, 15);
      }
    } catch (err) {
      console.error("Failed to add signature:", err);
    }
  }

  // Signature line
  doc.setDrawColor(...mutedColor);
  doc.line(sigX, sigY, sigX + 40, sigY);
  doc.setFontSize(10);
  doc.setTextColor(...textColor);
  doc.text(template.signature_title, sigX + 20, sigY + 6, { align: "center" });

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text(template.footer_text, pageWidth / 2, pageHeight - 18, { align: "center" });

  doc.save(`Admin_Authorization_${data.certificateNumber}.pdf`);
};
