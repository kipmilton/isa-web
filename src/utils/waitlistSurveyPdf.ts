import { jsPDF } from 'jspdf';

const fields: [string, string][] = [
  ['user_id', 'Account ID'], ['id', 'Survey ID'], ['user_type', 'Account type'],
  ['first_name', 'First name'], ['last_name', 'Last name'], ['email', 'Email'],
  ['access_status', 'Access status'], ['phone_number', 'Phone'], ['brand_name', 'Brand / company'],
  ['county', 'County'], ['location', 'Location'], ['created_at', 'Submitted at'], ['updated_at', 'Updated at'],
  ['categories', 'Product categories'], ['expected_solution', 'Expected solution'],
  ['fulfillment_preference', 'Fulfilment preference'], ['exciting_feature', 'Most exciting feature'],
  ['additional_thoughts', 'Additional thoughts'], ['vendor_brand_name', 'Vendor brand'],
  ['vendor_phone', 'Vendor phone'], ['vendor_county', 'Vendor county'], ['vendor_products', 'Vendor products'],
  ['vendor_challenge', 'Vendor challenge'], ['vendor_expectation', 'Vendor expectations'],
  ['vendor_value_props', 'Vendor value propositions'], ['vendor_product_count', 'Product count'],
  ['vendor_prelaunch_upload', 'Prelaunch upload preference'], ['detected_city', 'Detected city'],
  ['detected_region', 'Detected region'], ['source_platform', 'Source platform'], ['source', 'Survey source'],
];

export function surveyPdfEntries(row: Record<string, any>): [string, string][] {
  const format = (value: any): string => Array.isArray(value) ? value.map(format).join('; ') :
    typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '');
  const known = new Set(fields.map(([key]) => key));
  return [...fields, ...Object.keys(row).filter(key => !known.has(key) && key !== 'completed').map(key => [key, key.replace(/_/g, ' ')] as [string, string])]
    .filter(([key]) => row[key] !== null && row[key] !== undefined && format(row[key]).length > 0)
    .map(([key, label]) => [label, format(row[key])]);
}

export function buildWaitlistSurveyPdf(rows: Record<string, any>[], doc = new jsPDF()) {
  const completed = rows.filter(row => row.completed === true);
  if (!completed.length) throw new Error('No completed surveys match the current filters.');
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 16;
  let y = margin;
  const line = (text: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 10);
    // Wrap first, then paginate line by line so long answers are never clipped.
    for (const part of doc.splitTextToSize(text, width - margin * 2)) {
      if (y > height - margin - 8) { doc.addPage(); y = margin; }
      doc.text(part, margin, y); y += 5;
    }
  };
  completed.forEach((row, index) => {
    if (index) doc.addPage();
    y = margin;
    line(`MyPlug - Completed waitlist survey ${index + 1} of ${completed.length}`, true);
    line('Historical survey record - retained after launch'); y += 4;
    for (const [label, value] of surveyPdfEntries(row)) { line(label, true); line(value); y += 3; }
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(`MyPlug | Page ${page} of ${pages}`, margin, height - 8);
  }
  return doc;
}

export function downloadWaitlistSurveyPdf(rows: Record<string, any>[]) {
  buildWaitlistSurveyPdf(rows).save(`myplug-completed-surveys-${new Date().toISOString().slice(0, 10)}.pdf`);
}
