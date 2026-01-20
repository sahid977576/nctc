import { jsPDF } from "jspdf";
import { format } from "date-fns";

interface PaymentRecord {
  id: string;
  amount: number;
  status: string;
  payment_date: string;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  courseName: string;
}

interface StatementData {
  studentName: string;
  rollNumber?: string;
  email?: string;
  phone?: string;
  payments: PaymentRecord[];
  generatedDate: Date;
}

export const generatePaymentStatementPDF = async (data: StatementData) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const primaryColor: [number, number, number] = [30, 58, 95];
  const secondaryColor: [number, number, number] = [201, 162, 39];
  const successColor: [number, number, number] = [34, 197, 94];
  const warningColor: [number, number, number] = [234, 179, 8];
  const errorColor: [number, number, number] = [239, 68, 68];

  // Border
  doc.setDrawColor(...secondaryColor);
  doc.setLineWidth(1);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Header
  doc.setFillColor(...primaryColor);
  doc.rect(8, 8, pageWidth - 16, 30, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("NATIONAL COMPUTER TRAINING CENTER", pageWidth / 2, 22, { align: "center" });

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("PAYMENT STATEMENT", pageWidth / 2, 32, { align: "center" });

  // Student Info Section
  let yPos = 50;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("STUDENT DETAILS", 15, yPos);
  
  doc.setDrawColor(...secondaryColor);
  doc.setLineWidth(0.5);
  doc.line(15, yPos + 2, pageWidth - 15, yPos + 2);

  yPos += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  doc.text("Name:", 15, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.studentName, 45, yPos);

  doc.setFont("helvetica", "normal");
  doc.text("Roll Number:", 110, yPos);
  doc.setFont("helvetica", "bold");
  doc.text(data.rollNumber || "N/A", 140, yPos);

  yPos += 8;
  doc.setFont("helvetica", "normal");
  doc.text("Email:", 15, yPos);
  doc.text(data.email || "N/A", 45, yPos);

  doc.text("Statement Date:", 110, yPos);
  doc.text(format(data.generatedDate, "MMMM d, yyyy"), 145, yPos);

  // Summary Section
  yPos += 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("PAYMENT SUMMARY", 15, yPos);
  doc.line(15, yPos + 2, pageWidth - 15, yPos + 2);

  yPos += 10;
  
  const successfulPayments = data.payments.filter(p => p.status === "success");
  const pendingPayments = data.payments.filter(p => p.status === "pending");
  const failedPayments = data.payments.filter(p => p.status === "failed");
  const totalPaid = successfulPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalPending = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

  // Summary boxes
  const boxWidth = 42;
  const boxHeight = 22;
  const startX = 15;
  const gap = 8;

  // Total Transactions
  doc.setFillColor(240, 240, 245);
  doc.roundedRect(startX, yPos, boxWidth, boxHeight, 2, 2, "F");
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("TOTAL TRANSACTIONS", startX + boxWidth / 2, yPos + 6, { align: "center" });
  doc.setTextColor(...primaryColor);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`${data.payments.length}`, startX + boxWidth / 2, yPos + 16, { align: "center" });

  // Successful
  const box2X = startX + boxWidth + gap;
  doc.setFillColor(240, 255, 245);
  doc.roundedRect(box2X, yPos, boxWidth, boxHeight, 2, 2, "F");
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("SUCCESSFUL", box2X + boxWidth / 2, yPos + 6, { align: "center" });
  doc.setTextColor(...successColor);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`${successfulPayments.length}`, box2X + boxWidth / 2, yPos + 16, { align: "center" });

  // Pending
  const box3X = box2X + boxWidth + gap;
  doc.setFillColor(255, 250, 235);
  doc.roundedRect(box3X, yPos, boxWidth, boxHeight, 2, 2, "F");
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text("PENDING", box3X + boxWidth / 2, yPos + 6, { align: "center" });
  doc.setTextColor(...warningColor);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`${pendingPayments.length}`, box3X + boxWidth / 2, yPos + 16, { align: "center" });

  // Total Paid
  const box4X = box3X + boxWidth + gap;
  doc.setFillColor(...secondaryColor);
  doc.roundedRect(box4X, yPos, boxWidth, boxHeight, 2, 2, "F");
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(255, 255, 255);
  doc.text("TOTAL PAID", box4X + boxWidth / 2, yPos + 6, { align: "center" });
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`₹${totalPaid.toLocaleString()}`, box4X + boxWidth / 2, yPos + 16, { align: "center" });

  // Transaction Table
  yPos += boxHeight + 15;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("TRANSACTION DETAILS", 15, yPos);
  doc.line(15, yPos + 2, pageWidth - 15, yPos + 2);

  yPos += 8;

  // Table Header
  doc.setFillColor(...primaryColor);
  doc.rect(15, yPos, pageWidth - 30, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  
  doc.text("Date", 18, yPos + 5.5);
  doc.text("Course", 45, yPos + 5.5);
  doc.text("Amount", 105, yPos + 5.5);
  doc.text("Status", 135, yPos + 5.5);
  doc.text("Transaction ID", 160, yPos + 5.5);

  yPos += 8;

  // Table Rows
  doc.setFontSize(7);
  data.payments.forEach((payment, index) => {
    if (yPos > pageHeight - 40) {
      // Add new page if needed
      doc.addPage();
      yPos = 20;
    }

    const rowBg = index % 2 === 0 ? [250, 250, 250] : [255, 255, 255];
    doc.setFillColor(rowBg[0], rowBg[1], rowBg[2]);
    doc.rect(15, yPos, pageWidth - 30, 8, "F");

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.text(format(new Date(payment.payment_date), "dd/MM/yyyy"), 18, yPos + 5.5);
    
    // Truncate course name if too long
    const courseName = payment.courseName.length > 25 
      ? payment.courseName.substring(0, 22) + "..." 
      : payment.courseName;
    doc.text(courseName, 45, yPos + 5.5);
    
    doc.setFont("helvetica", "bold");
    doc.text(`₹${payment.amount.toLocaleString()}`, 105, yPos + 5.5);

    // Status with color
    if (payment.status === "success") {
      doc.setTextColor(...successColor);
      doc.text("Success", 135, yPos + 5.5);
    } else if (payment.status === "pending") {
      doc.setTextColor(...warningColor);
      doc.text("Pending", 135, yPos + 5.5);
    } else {
      doc.setTextColor(...errorColor);
      doc.text("Failed", 135, yPos + 5.5);
    }

    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    const txnId = payment.razorpay_payment_id || payment.razorpay_order_id || "-";
    const displayTxnId = txnId.length > 15 ? txnId.substring(0, 12) + "..." : txnId;
    doc.text(displayTxnId, 160, yPos + 5.5);

    yPos += 8;
  });

  // Table border
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);

  // Grand Total
  yPos += 5;
  doc.setFillColor(240, 240, 240);
  doc.rect(15, yPos, pageWidth - 30, 10, "F");
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("TOTAL AMOUNT PAID:", 18, yPos + 7);
  doc.setTextColor(...primaryColor);
  doc.setFontSize(12);
  doc.text(`₹${totalPaid.toLocaleString()}`, pageWidth - 50, yPos + 7);

  if (totalPending > 0) {
    yPos += 10;
    doc.setFillColor(255, 250, 235);
    doc.rect(15, yPos, pageWidth - 30, 10, "F");
    doc.setTextColor(...warningColor);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("PENDING AMOUNT:", 18, yPos + 7);
    doc.setFontSize(12);
    doc.text(`₹${totalPending.toLocaleString()}`, pageWidth - 50, yPos + 7);
  }

  // Footer
  doc.setTextColor(120, 120, 120);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text("This is a computer-generated statement and does not require a physical signature.", pageWidth / 2, pageHeight - 18, { align: "center" });
  doc.text(`Generated on: ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}`, pageWidth / 2, pageHeight - 13, { align: "center" });

  // Save PDF
  const fileName = `Payment_Statement_${data.rollNumber || data.studentName.replace(/\s+/g, "_")}_${format(new Date(), "yyyy-MM-dd")}.pdf`;
  doc.save(fileName);
};
