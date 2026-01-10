import { jsPDF } from "jspdf";
import { format } from "date-fns";
import QRCode from "qrcode";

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
}

export const generateCertificatePDF = async (data: CertificateData) => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Generate QR code
  const verificationUrl = `${window.location.origin}/verify-certificate?cert=${encodeURIComponent(data.certificateNumber)}`;
  let qrCodeDataUrl = "";
  try {
    qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 200,
      margin: 1,
      color: {
        dark: "#8B4513",
        light: "#FDF5E6",
      },
    });
  } catch (err) {
    console.error("Failed to generate QR code:", err);
  }

  // Background gradient effect (using rectangles)
  doc.setFillColor(253, 245, 230); // Cream background
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Decorative border
  doc.setDrawColor(184, 134, 11); // Gold color
  doc.setLineWidth(3);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setLineWidth(1);
  doc.rect(15, 15, pageWidth - 30, pageHeight - 30);

  // Corner decorations
  const cornerSize = 20;
  doc.setFillColor(184, 134, 11);
  // Top left
  doc.triangle(10, 10, 10 + cornerSize, 10, 10, 10 + cornerSize, "F");
  // Top right
  doc.triangle(pageWidth - 10, 10, pageWidth - 10 - cornerSize, 10, pageWidth - 10, 10 + cornerSize, "F");
  // Bottom left
  doc.triangle(10, pageHeight - 10, 10 + cornerSize, pageHeight - 10, 10, pageHeight - 10 - cornerSize, "F");
  // Bottom right
  doc.triangle(pageWidth - 10, pageHeight - 10, pageWidth - 10 - cornerSize, pageHeight - 10, pageWidth - 10, pageHeight - 10 - cornerSize, "F");

  // Header text
  doc.setTextColor(139, 69, 19); // Brown
  doc.setFontSize(14);
  doc.setFont("helvetica", "normal");
  doc.text("NATIONAL COMPUTER TRAINING CENTER", pageWidth / 2, 35, { align: "center" });

  // Certificate title
  doc.setTextColor(184, 134, 11); // Gold
  doc.setFontSize(36);
  doc.setFont("helvetica", "bold");
  doc.text("CERTIFICATE", pageWidth / 2, 52, { align: "center" });

  doc.setFontSize(18);
  doc.setFont("helvetica", "normal");
  doc.text("OF COMPLETION", pageWidth / 2, 62, { align: "center" });

  // Decorative line
  doc.setDrawColor(184, 134, 11);
  doc.setLineWidth(0.5);
  doc.line(pageWidth / 2 - 60, 68, pageWidth / 2 + 60, 68);

  // This is to certify text
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(12);
  doc.text("This is to certify that", pageWidth / 2, 82, { align: "center" });

  // Student name
  doc.setTextColor(33, 33, 33);
  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.text(data.studentName, pageWidth / 2, 95, { align: "center" });

  // Decorative line under name
  doc.setDrawColor(184, 134, 11);
  doc.line(pageWidth / 2 - 50, 100, pageWidth / 2 + 50, 100);

  // Roll number if available
  if (data.rollNumber) {
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Roll Number: ${data.rollNumber}`, pageWidth / 2, 108, { align: "center" });
  }

  // Has successfully completed text
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(12);
  doc.text("has successfully completed the course", pageWidth / 2, 118, { align: "center" });

  // Course name
  doc.setTextColor(33, 33, 33);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text(data.courseName, pageWidth / 2, 130, { align: "center" });

  // Course duration
  if (data.courseDuration) {
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Duration: ${data.courseDuration} months`, pageWidth / 2, 138, { align: "center" });
  }

  // Grade and score section
  let yPos = 150;
  if (data.grade || data.finalScore) {
    doc.setFontSize(12);
    let gradeText = "";
    if (data.grade && data.finalScore) {
      gradeText = `Grade: ${data.grade} | Final Score: ${data.finalScore.toFixed(1)}%`;
    } else if (data.grade) {
      gradeText = `Grade: ${data.grade}`;
    } else if (data.finalScore) {
      gradeText = `Final Score: ${data.finalScore.toFixed(1)}%`;
    }
    doc.setTextColor(184, 134, 11);
    doc.setFont("helvetica", "bold");
    doc.text(gradeText, pageWidth / 2, yPos, { align: "center" });
    yPos += 10;
  }

  // Issue date
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Issued on ${format(new Date(data.issueDate), "MMMM d, yyyy")}`, pageWidth / 2, yPos + 5, { align: "center" });

  // Footer section - Certificate number and signature lines
  const footerY = pageHeight - 40;

  // Certificate number
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(9);
  doc.text(`Certificate No: ${data.certificateNumber}`, pageWidth / 2, footerY + 20, { align: "center" });

  // Signature lines
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  
  // Left signature
  doc.line(50, footerY, 110, footerY);
  doc.setFontSize(10);
  doc.text("Director", 80, footerY + 6, { align: "center" });
  doc.setFontSize(8);
  doc.text("NCTC", 80, footerY + 11, { align: "center" });

  // Right signature  
  doc.line(pageWidth - 110, footerY, pageWidth - 50, footerY);
  doc.text("Course Instructor", pageWidth - 80, footerY + 6, { align: "center" });

  // QR Code in bottom right corner
  if (qrCodeDataUrl) {
    const qrSize = 25;
    const qrX = pageWidth - 45;
    const qrY = pageHeight - 50;
    
    // QR code background
    doc.setFillColor(253, 245, 230);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "F");
    doc.setDrawColor(184, 134, 11);
    doc.setLineWidth(0.5);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 10, 2, 2, "S");
    
    // Add QR code image
    doc.addImage(qrCodeDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    
    // Label under QR code
    doc.setFontSize(5);
    doc.setTextColor(139, 69, 19);
    doc.text("Scan to verify", qrX + qrSize / 2, qrY + qrSize + 4, { align: "center" });
  }

  // Verification text
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text("This certificate can be verified online | Digitally issued and verified", pageWidth / 2, pageHeight - 15, { align: "center" });

  // Save the PDF
  doc.save(`Certificate_${data.certificateNumber}.pdf`);
};
