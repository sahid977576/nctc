import { jsPDF } from "jspdf";
import QRCode from "qrcode";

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

const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};

export const generateStudentIDCard = async (data: StudentIDCardData) => {
  // ID Card dimensions (credit card size: 85.6mm x 53.98mm, we'll use slightly larger)
  const cardWidth = 90;
  const cardHeight = 55;
  
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [cardWidth, cardHeight],
  });

  const primaryColor = "#1e3a5f";
  const secondaryColor = "#c9a227";
  const primaryRgb = hexToRgb(primaryColor);
  const secondaryRgb = hexToRgb(secondaryColor);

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
  doc.text("NATIONAL COMPUTER TRAINING CENTER", cardWidth / 2, 5, { align: "center" });
  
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
  if (data.photoUrl) {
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
  if (data.courseName) {
    doc.setFont("helvetica", "bold");
    doc.text("Course:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    const courseText = data.courseName.length > 20 ? data.courseName.substring(0, 20) + "..." : data.courseName;
    doc.text(courseText, detailsX + 14, detailsY);
    detailsY += lineHeight;
  }

  // Valid Until
  if (data.validUntil) {
    doc.setFont("helvetica", "bold");
    doc.text("Valid Until:", detailsX, detailsY);
    doc.setFont("helvetica", "normal");
    doc.text(data.validUntil, detailsX + 18, detailsY);
  }

  // QR Code for verification
  const qrSize = 18;
  const qrX = cardWidth - qrSize - 5;
  const qrY = 18;

  try {
    const verificationUrl = `${window.location.origin}/verify-student?roll=${encodeURIComponent(data.rollNumber)}`;
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 200,
      margin: 1,
      color: {
        dark: primaryColor,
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

  // Footer bar
  doc.setFillColor(...secondaryRgb);
  doc.rect(0, cardHeight - 6, cardWidth, 6, "F");

  // Footer text
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5);
  doc.text("If found, please return to NCTC | Contact: nctcon6@gmail.com", cardWidth / 2, cardHeight - 2.5, { align: "center" });

  // Decorative corner accents
  doc.setFillColor(...primaryRgb);
  doc.triangle(0, cardHeight - 6, 0, cardHeight - 12, 6, cardHeight - 6, "F");
  doc.triangle(cardWidth, cardHeight - 6, cardWidth, cardHeight - 12, cardWidth - 6, cardHeight - 6, "F");

  // Save the PDF
  doc.save(`ID_Card_${data.rollNumber}.pdf`);
};
