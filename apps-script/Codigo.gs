function doGet(e) {
  inicializarEstructuraCompleta();
  const sheetName = (e && e.parameter && e.parameter.sheet) ? e.parameter.sheet : 'Prestamos';
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) return jsonResponse([]);
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return jsonResponse([]);
  const headers = rows.shift();
  const data = rows.map(function(row) {
    let obj = {};
    headers.forEach(function(h, i) {
      if (h) obj[h] = row[i] !== undefined ? row[i] : '';
    });
    return obj;
  });
  return jsonResponse(data);
}
function doPost(e) {
  try {
    inicializarEstructuraCompleta();
    const contents = e.postData ? e.postData.contents : '{}';
    const body = JSON.parse(contents);
    const sheetName = body.sheet || 'Prestamos';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
    if (body.values && Array.isArray(body.values)) {
      const rowValues = body.values;
      const targetId = String(rowValues[0] || '').trim();
      const allData = sheet.getDataRange().getValues();
      let rowIndexFound = -1;
      if (targetId && allData.length > 1) {
        for (let i = 1; i < allData.length; i++) {
          if (String(allData[i][0]).trim() === targetId) {
            rowIndexFound = i + 1;
            break;
          }
        }
      }
      if (rowIndexFound > 1) {
        sheet.getRange(rowIndexFound, 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        sheet.appendRow(rowValues);
        const lastRow = sheet.getLastRow();
        if (sheetName === 'Prestamos') sheet.getRange(lastRow, 6, 1, 2).setNumberFormat('$#,##0.00');
        else if (sheetName === 'Gastos' || sheetName === 'Ingresos') sheet.getRange(lastRow, 5, 1, 1).setNumberFormat('$#,##0.00');
      }
    }
    return jsonResponse({ status: 'success' });
  } catch (err) { return jsonResponse({ status: 'error', message: err.toString() }); }
}
function jsonResponse(d) { return ContentService.createTextOutput(JSON.stringify(d)).setMimeType(ContentService.MimeType.JSON); }
function inicializarEstructuraCompleta() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let dashboard = ss.getSheetByName('📊 Resumen');
  if (!dashboard) {
    dashboard = ss.insertSheet('📊 Resumen', 0);
    dashboard.setTabColor('#2563eb');
    dashboard.getRange('A1:B1').merge().setValue('📊 PANEL DE CONTROL - FINANZAS').setFontWeight('bold').setFontSize(13).setFontColor('#ffffff').setBackground('#1e3a8a').setHorizontalAlignment('center');
    dashboard.getRange('A3:B3').setValues([['MÉTRICA', 'TOTAL ($)']]).setFontWeight('bold').setBackground('#334155').setFontColor('#ffffff');
    dashboard.getRange('A4:B7').setValues([
      ['💰 Total Ingresos', '=IFERROR(SUM(Ingresos!E2:E), 0)'],
      ['💸 Total Gastos', '=IFERROR(SUM(Gastos!E2:E), 0)'],
      ['🟢 Me deben (Presté)', '=IFERROR(SUMIFS(Prestamos!G2:G, Prestamos!C2:C, "*Dado*"), 0)'],
      ['🔴 Yo debo (Prestaron)', '=IFERROR(SUMIFS(Prestamos!G2:G, Prestamos!C2:C, "*Recibido*"), 0)']
    ]).setFontSize(11);
    dashboard.getRange('A9:B9').setValues([['💵 DISPONIBLE NETO', '=B4-B5+B6-B7']]).setFontWeight('bold').setFontSize(12).setBackground('#052e16').setFontColor('#4ade80');
    dashboard.getRange('B4:B9').setNumberFormat('$#,##0.00');
    dashboard.setColumnWidth(1, 240);
    dashboard.setColumnWidth(2, 160);
  }
  let prestamos = ss.getSheetByName('Prestamos');
  if (!prestamos) {
    prestamos = ss.insertSheet('Prestamos', 1);
    prestamos.setTabColor('#16a34a');
    const h = ['ID', 'Fecha', 'Tipo', 'Familiar / Persona', 'Teléfono', 'Monto Total', 'Saldo Pendiente', 'Estado', 'Observaciones', 'Cuotas'];
    prestamos.appendRow(h);
    prestamos.getRange(1, 1, 1, h.length).setFontWeight('bold').setFontColor('#fff').setBackground('#065f46').setHorizontalAlignment('center');
    prestamos.setFrozenRows(1);
  }
  let gastos = ss.getSheetByName('Gastos');
  if (!gastos) {
    gastos = ss.insertSheet('Gastos', 2);
    gastos.setTabColor('#dc2626');
    const h = ['ID', 'Fecha', 'Categoría', 'Detalle', 'Monto', 'Pagado por', 'Medio de Pago', 'Comprobante'];
    gastos.appendRow(h);
    gastos.getRange(1, 1, 1, h.length).setFontWeight('bold').setFontColor('#fff').setBackground('#991b1b').setHorizontalAlignment('center');
    gastos.setFrozenRows(1);
  }
  let ingresos = ss.getSheetByName('Ingresos');
  if (!ingresos) {
    ingresos = ss.insertSheet('Ingresos', 3);
    ingresos.setTabColor('#d97706');
    const h = ['ID', 'Fecha', 'Categoría', 'Detalle', 'Monto', 'Recibido por', 'Medio de Pago'];
    ingresos.appendRow(h);
    ingresos.getRange(1, 1, 1, h.length).setFontWeight('bold').setFontColor('#fff').setBackground('#92400e').setHorizontalAlignment('center');
    ingresos.setFrozenRows(1);
  }
}
