export function buildXeroInvoicePayload(params) {
  const dateStr = params.createdAt.slice(0, 10);
  return {
    Type: 'ACCREC',
    Contact: {
      Name: params.customerName || params.customerEmail,
      EmailAddress: params.customerEmail,
    },
    InvoiceNumber: params.invoiceNumber,
    Reference: params.orderNumber,
    Date: dateStr,
    DueDate: dateStr,
    CurrencyCode: params.currencyCode,
    LineAmountTypes: 'Exclusive',
    Status: params.isPaid ? 'AUTHORISED' : 'DRAFT',
    LineItems: params.items.map((it) => ({
      Description: `${it.productName} (${it.widthMm}x${it.heightMm}mm, ${it.materialName})`,
      Quantity: it.quantity,
      UnitAmount: Number((it.lineSubtotalNet / Math.max(it.quantity, 1)).toFixed(4)),
      AccountCode: it.xeroAccountCode || '200',
      TaxType: params.taxType || 'OUTPUT2',
      TaxAmount: Number(it.lineTaxAmount.toFixed(2)),
      LineAmount: Number(it.lineSubtotalNet.toFixed(2)),
      TrackingName1: 'Division',
      TrackingOption1: it.divisionSlug,
    })),
  };
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function serializeXeroInvoicesCsv(invoices) {
  const header = [
    '*ContactName',
    'EmailAddress',
    '*InvoiceNumber',
    'Reference',
    '*InvoiceDate',
    '*DueDate',
    '*Description',
    '*Quantity',
    '*UnitAmount',
    '*AccountCode',
    '*TaxType',
    'TaxAmount',
    'Currency',
    'TrackingName1',
    'TrackingOption1',
  ].join(',');

  const lines = [header];
  for (const inv of invoices) {
    for (const li of inv.LineItems) {
      lines.push(
        [
          inv.Contact.Name,
          inv.Contact.EmailAddress,
          inv.InvoiceNumber,
          inv.Reference,
          inv.Date,
          inv.DueDate,
          li.Description,
          li.Quantity,
          li.UnitAmount,
          li.AccountCode,
          li.TaxType,
          li.TaxAmount,
          inv.CurrencyCode,
          li.TrackingName1,
          li.TrackingOption1,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }
  return lines.join('\r\n');
}
