import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import type { CostSheetData } from '@/services/costSheetBuilder';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { formatCurrency, formatPercent } from '@/utils/formatters';

interface ExportMeta {
  title: string;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

function buildComparisonRows(analysis: ComparisonAnalysis, meta: ExportMeta) {
  const fmt = (val: number) => formatCurrency(val, meta.currency, meta.numberingSystem);
  return analysis.items.map((item) => {
    const { offer, breakdown } = item;
    return {
      Offer: getOfferDisplayName(offer),
      Mode: offer.pricingMode === 'all_inclusive' ? 'All-Inclusive Package' : 'Itemized',
      Location: offer.basicInfo.location || '-',
      Configuration: offer.basicInfo.configuration || '-',
      'Size (SFT)': offer.basicInfo.flatSizeSft,
      Floor: `${offer.basicInfo.floorNumber} / ${offer.basicInfo.totalFloors}`,
      'Basic / SFT': fmt(
        offer.pricingMode === 'all_inclusive' && breakdown.impliedPackage
          ? breakdown.impliedPackage.impliedBasicPricePerSft
          : breakdown.effectiveBasicPricePerSft
      ),
      'Basic / Package Price': fmt(
        offer.pricingMode === 'all_inclusive'
          ? breakdown.quotedPackagePrice
          : breakdown.basicPrice
      ),
      'Floor Rise': breakdown.floorRise.includedInPackage
        ? 'Included'
        : fmt(breakdown.floorRise.amount),
      'Facing Charges': breakdown.facingCharges.includedInPackage
        ? 'Included'
        : fmt(breakdown.facingCharges.amount),
      Amenities: fmt(breakdown.amenities.totalAdded),
      Parking: fmt(breakdown.parking.totalAdded),
      GST: breakdown.gst.includedInPackage ? 'Included' : fmt(breakdown.gst.amount),
      'Reg. & Stamp Duty': breakdown.registration.includedInPackage
        ? 'Included'
        : fmt(breakdown.registration.totalAdded),
      'Other / Handover': fmt(breakdown.otherExpenses.totalAdded),
      'Total Purchase Cost': fmt(breakdown.totalEstimatedPurchaseCost),
      'All-In / SFT': fmt(breakdown.allInclusivePricePerSft),
      'Diff vs Cheapest':
        item.differenceFromCheapest === 0 ? 'Cheapest' : `+${fmt(item.differenceFromCheapest)}`,
      Status: breakdown.hasCriticalMissingData
        ? 'Incomplete Data'
        : breakdown.isEstimated
        ? 'Estimated'
        : 'Confirmed',
    };
  });
}

export function exportComparisonToCsv(
  analysis: ComparisonAnalysis,
  meta: ExportMeta
): void {
  const rows = buildComparisonRows(analysis, meta);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const escapeCell = (value: unknown) => {
    const str = String(value ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) =>
      headers.map((h) => escapeCell(row[h as keyof typeof row])).join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, `${slugify(meta.title)}.csv`);
}

export function exportComparisonToExcel(
  analysis: ComparisonAnalysis,
  meta: ExportMeta
): void {
  const fmt = (val: number) => formatCurrency(val, meta.currency, meta.numberingSystem);

  const summaryRows = [
    { Metric: 'Comparison Title', Value: meta.title },
    { Metric: 'Generated On', Value: new Date().toLocaleString() },
    { Metric: 'Properties Compared', Value: analysis.comparedCount },
    {
      Metric: 'Lowest Total Cost',
      Value: analysis.cheapestOption
        ? `${getOfferDisplayName(analysis.cheapestOption.offer)} — ${fmt(
            analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost
          )}`
        : 'N/A',
    },
    {
      Metric: 'Highest Total Cost',
      Value: analysis.mostExpensiveOption
        ? `${getOfferDisplayName(analysis.mostExpensiveOption.offer)} — ${fmt(
            analysis.mostExpensiveOption.breakdown.totalEstimatedPurchaseCost
          )}`
        : 'N/A',
    },
    {
      Metric: 'Potential Savings',
      Value: `${fmt(analysis.potentialSavings)} (${formatPercent(
        analysis.potentialSavingsPercent
      )})`,
    },
    {
      Metric: 'Average All-Inclusive / SFT',
      Value: fmt(analysis.averageAllInclusivePerSft),
    },
  ];

  const numericComparisonRows = analysis.items.map((item) => {
    const { offer, breakdown } = item;
    return {
      Offer: getOfferDisplayName(offer),
      Builder_Seller: offer.basicInfo.builderOrSellerName,
      Project: offer.basicInfo.projectName,
      Pricing_Mode: offer.pricingMode,
      Location: offer.basicInfo.location,
      Configuration: offer.basicInfo.configuration,
      Flat_Size_SFT: offer.basicInfo.flatSizeSft,
      Floor: offer.basicInfo.floorNumber,
      Basic_Price_Per_SFT: breakdown.effectiveBasicPricePerSft,
      Base_Or_Package_Amount:
        offer.pricingMode === 'all_inclusive'
          ? breakdown.quotedPackagePrice
          : breakdown.basicPrice,
      Implied_Net_Base_Price: breakdown.impliedPackage?.impliedBasicPrice ?? breakdown.basicPrice,
      Floor_Rise_Added: breakdown.floorRise.amount,
      Facing_Charges_Added: breakdown.facingCharges.amount,
      Amenities_Added: breakdown.amenities.totalAdded,
      Parking_Added: breakdown.parking.totalAdded,
      GST_Added: breakdown.gst.amount,
      Registration_And_Stamp_Added: breakdown.registration.totalAdded,
      Other_Handover_Expenses_Added: breakdown.otherExpenses.totalAdded,
      Total_Estimated_Purchase_Cost: breakdown.totalEstimatedPurchaseCost,
      All_Inclusive_Per_SFT: breakdown.allInclusivePricePerSft,
      Diff_From_Cheapest: item.differenceFromCheapest,
      Notes: offer.basicInfo.notes,
    };
  });

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  const wsComparison = XLSX.utils.json_to_sheet(numericComparisonRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
  XLSX.utils.book_append_sheet(wb, wsComparison, 'Property Comparison');
  XLSX.writeFile(wb, `${slugify(meta.title)}.xlsx`);
}

export function exportComparisonToPdf(
  analysis: ComparisonAnalysis,
  meta: ExportMeta
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const fmt = (val: number) => formatCurrency(val, meta.currency, meta.numberingSystem);

  doc.setFontSize(16);
  doc.setTextColor(15, 41, 74);
  doc.text(meta.title || 'Property Price Comparison Report', 40, 42);

  doc.setFontSize(9);
  doc.setTextColor(90, 100, 115);
  doc.text(
    `Generated ${new Date().toLocaleDateString()} • Currency: ${meta.currency} • All rate-derived amounts are estimates`,
    40,
    58
  );

  if (analysis.canRecommendBestValue && analysis.cheapestOption) {
    doc.setFontSize(10);
    doc.setTextColor(4, 120, 87);
    doc.text(
      `Best Value: ${getOfferDisplayName(analysis.cheapestOption.offer)} (${fmt(
        analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost
      )}) — Potential Savings: ${fmt(analysis.potentialSavings)} (${formatPercent(
        analysis.potentialSavingsPercent
      )})`,
      40,
      78
    );
  } else if (analysis.incompleteProperties.length > 0) {
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9);
    doc.text(
      `Incomplete Data Warning: ${analysis.incompleteProperties.length} offer(s) missing required cost inputs.`,
      40,
      78
    );
  }

  const head = [
    [
      'Offer',
      'Mode',
      'SFT',
      'Base / Pkg',
      'Floor Rise',
      'Facing',
      'Amenities',
      'Parking',
      'GST',
      'Reg & Stamp',
      'Other Exp',
      'Total Cost',
      'All-In / SFT',
      'vs Cheapest',
    ],
  ];

  const body = analysis.items.map((item) => {
    const { offer, breakdown } = item;
    return [
      getOfferDisplayName(offer),
      offer.pricingMode === 'all_inclusive' ? 'Package' : 'Itemized',
      String(offer.basicInfo.flatSizeSft || 0),
      fmt(
        offer.pricingMode === 'all_inclusive'
          ? breakdown.quotedPackagePrice
          : breakdown.basicPrice
      ),
      breakdown.floorRise.includedInPackage ? 'Incl.' : fmt(breakdown.floorRise.amount),
      breakdown.facingCharges.includedInPackage ? 'Incl.' : fmt(breakdown.facingCharges.amount),
      fmt(breakdown.amenities.totalAdded),
      fmt(breakdown.parking.totalAdded),
      breakdown.gst.includedInPackage ? 'Incl.' : fmt(breakdown.gst.amount),
      breakdown.registration.includedInPackage
        ? 'Incl.'
        : fmt(breakdown.registration.totalAdded),
      fmt(breakdown.otherExpenses.totalAdded),
      fmt(breakdown.totalEstimatedPurchaseCost),
      fmt(breakdown.allInclusivePricePerSft),
      item.differenceFromCheapest === 0 ? 'Lowest' : `+${fmt(item.differenceFromCheapest)}`,
    ];
  });

  autoTable(doc, {
    startY: 94,
    head,
    body,
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 41, 74], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  if (analysis.insights.length > 0) {
    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 300;
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Key Savings Insights:', 40, finalY + 24);
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    analysis.insights.forEach((insight, idx) => {
      doc.text(`• ${insight}`, 44, finalY + 42 + idx * 14, { maxWidth: 760 });
    });
  }

  doc.save(`${slugify(meta.title)}.pdf`);
}

function pdfSafeText(text: string): string {
  return text.replace(/₹/g, 'Rs. ');
}

export function exportOfferCostSheetToPdf(sheet: CostSheetData, filenameTitle?: string): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(sheet.projectHeader), 44, 46);

  let y = 62;
  if (sheet.sellerHeader) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafeText(sheet.sellerHeader), 44, y);
    y += 16;
  }

  if (sheet.unitDetails.length > 0) {
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    sheet.unitDetails.forEach((line) => {
      doc.text(pdfSafeText(line), 44, y);
      y += 15;
    });
  }

  const allRows = [
    ...sheet.sectionARows.map((r) => ({ row: r })),
    { row: sheet.subtotalARow },
    ...sheet.sectionBRows.map((r) => ({ row: r })),
    ...(sheet.subtotalBRow ? [{ row: sheet.subtotalBRow }] : []),
    ...(sheet.totalBeforeHandoverRow ? [{ row: sheet.totalBeforeHandoverRow }] : []),
    ...sheet.sectionCRows.map((r) => ({ row: r })),
    ...(sheet.subtotalCRow ? [{ row: sheet.subtotalCRow }] : []),
    ...(sheet.totalAfterCRow ? [{ row: sheet.totalAfterCRow }] : []),
    ...sheet.sectionDRows.map((r) => ({ row: r })),
    ...(sheet.subtotalDRow ? [{ row: sheet.subtotalDRow }] : []),
    { row: sheet.grandTotalRow },
  ];

  const body = allRows.map(({ row }) => {
    if (row.isSectionBanner) {
      return [
        {
          content: pdfSafeText(row.label),
          colSpan: 2,
          styles: { fontStyle: 'bold' as const, fillColor: [241, 245, 249] as [number, number, number] },
        },
      ];
    }
    const valStr = row.strikeValueText
      ? `${row.valueText}\n(was ${row.strikeValueText})`
      : row.valueText;
    return [pdfSafeText(row.label), pdfSafeText(valStr)];
  });

  autoTable(doc, {
    startY: y + 8,
    margin: { left: 44, right: 44 },
    theme: 'grid',
    body,
    styles: {
      fontSize: 9.5,
      cellPadding: 6,
      lineColor: [30, 41, 59],
      lineWidth: 0.6,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 'auto', halign: 'left' },
      1: { cellWidth: 165, halign: 'right' },
    },
    didParseCell: (data) => {
      const entry = allRows[data.row.index];
      if (!entry) return;
      if (entry.row.isGrandTotal) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 11.5;
        data.cell.styles.fillColor = [241, 245, 249];
      } else if (entry.row.isHighlightTotal) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [239, 246, 255];
      } else if (entry.row.isSubtotal) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [248, 250, 252];
      } else if (entry.row.isSubtleNote) {
        data.cell.styles.fontSize = 8.5;
        data.cell.styles.textColor = [71, 85, 105];
      }
    },
  });

  let footerY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 200) +
    14;

  if (sheet.downPaymentRows.length > 0) {
    const dpBody = sheet.downPaymentRows.map((row) => {
      if (row.isSectionBanner) {
        return [
          {
            content: pdfSafeText(row.label),
            colSpan: 2,
            styles: { fontStyle: 'bold' as const, fillColor: [241, 245, 249] as [number, number, number] },
          },
        ];
      }
      return [pdfSafeText(row.label), pdfSafeText(row.valueText)];
    });

    autoTable(doc, {
      startY: footerY,
      margin: { left: 44, right: 44 },
      theme: 'grid',
      body: dpBody,
      styles: {
        fontSize: 9.5,
        cellPadding: 6,
        lineColor: [30, 41, 59],
        lineWidth: 0.6,
        textColor: [15, 23, 42],
      },
      columnStyles: {
        0: { cellWidth: 'auto', halign: 'left' },
        1: { cellWidth: 165, halign: 'right' },
      },
      didParseCell: (data) => {
        const dpRow = sheet.downPaymentRows[data.row.index];
        if (!dpRow) return;
        if (dpRow.isHighlightTotal) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [239, 246, 255];
        } else if (dpRow.isSubtotal) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [248, 250, 252];
        } else if (dpRow.isSubtleNote) {
          data.cell.styles.fontSize = 8.5;
          data.cell.styles.textColor = [71, 85, 105];
        }
      },
    });

    footerY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? footerY + 60) +
      16;
  }

  if (sheet.allInclusivePerSftText) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(pdfSafeText(sheet.allInclusivePerSftText), 44, footerY);
    footerY += 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Please Note:-', 44, footerY);
  footerY += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  sheet.pleaseNoteLines.forEach((line) => {
    doc.text(pdfSafeText(line), 44, footerY, { maxWidth: 505 });
    footerY += 13;
  });

  if (sheet.validUntilText) {
    footerY += 4;
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafeText(sheet.validUntilText), 44, footerY);
    footerY += 14;
  }

  if (sheet.termsLines.length > 0) {
    footerY += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Terms & Conditions:', 44, footerY);
    footerY += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    sheet.termsLines.forEach((line) => {
      const split = doc.splitTextToSize(pdfSafeText(line), 505);
      doc.text(split, 44, footerY);
      footerY += split.length * 12;
    });
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafeText(sheet.generatedDateText), 44, footerY + 8);

  doc.save(`${slugify(filenameTitle || sheet.projectHeader || 'cost-sheet')}.pdf`);
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'property-comparison'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
