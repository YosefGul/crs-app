import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { saveAs } from "file-saver";

export const exportToCSV = (data: any[], filename: string) => {
  if (data.length === 0) return;

  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(","),
    ...data.map((row) =>
      headers
        .map((header) => {
          const value = row[header];
          return typeof value === "string" && value.includes(",")
            ? `"${value}"`
            : value;
        })
        .join(",")
    ),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  saveAs(blob, `${filename}.csv`);
};

export const exportToPDF = (
  title: string,
  headers: string[],
  data: any[][],
  filename: string,
  companyName: string = "ConsultCRM"
) => {
  const doc = new jsPDF();

  // Add Company Name
  doc.setFontSize(18);
  doc.text(companyName, 14, 20);

  // Add Report Title
  doc.setFontSize(14);
  doc.text(title, 14, 30);

  // Add Date
  doc.setFontSize(10);
  doc.text(`Tarih: ${new Date().toLocaleDateString("tr-TR")}`, 14, 38);

  // Add Table
  autoTable(doc, {
    head: [headers],
    body: data,
    startY: 45,
    styles: { font: "helvetica", fontSize: 9 },
    headStyles: { fillColor: [41, 128, 185] },
  });

  doc.save(`${filename}.pdf`);
};
