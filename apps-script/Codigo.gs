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
    if (body.action === 'copiaCompleta') return copiarTodo(body);
    const sheetName = body.sheet || 'Prestamos';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
    if (body.values && Array.isArray(body.values)) {
      const rowValues = prepararFila(sheet, body);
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
// La app manda siempre la lista completa y acá se reemplazan las filas. Respeta
// las columnas que tenga la hoja: una columna que la app no conoce queda vacía.
function copiarTodo(body) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const props = PropertiesService.getScriptProperties();
    const duenio = props.getProperty('CUENTA');
    if (duenio && duenio !== body.cuenta) throw new Error('Esta planilla ya es la copia de otra cuenta.');
    const nombres = ['Prestamos', 'Gastos', 'Ingresos'];
    nombres.forEach(function(n) {
      if (!Array.isArray(body.hojas && body.hojas[n])) throw new Error('Faltan datos de ' + n + '.');
    });
    // Antes de reemplazar por primera vez, guarda cada hoja como estaba.
    nombres.forEach(function(n) {
      const nombreCopia = n + ' (antes de la copia)';
      if (!ss.getSheetByName(nombreCopia)) ss.getSheetByName(n).copyTo(ss).setName(nombreCopia);
    });
    props.setProperty('CUENTA', body.cuenta);
    nombres.forEach(function(n) { reemplazarFilas(ss.getSheetByName(n), body.hojas[n]); });
    return jsonResponse({ status: 'success', copia: true });
  } finally { lock.releaseLock(); }
}
function simplificar(nombre) { return String(nombre).toLowerCase().replace(/\s/g, ''); }
function reemplazarFilas(sheet, registros) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(simplificar);
  const filas = registros.map(function(registro) {
    const porNombre = {};
    Object.keys(registro).forEach(function(k) { porNombre[simplificar(k)] = registro[k]; });
    return headers.map(function(h) {
      const v = porNombre[h];
      if (v === undefined || v === null) return '';
      // Un texto que empieza con = se tomaría como fórmula.
      return typeof v === 'string' && v.charAt(0) === '=' ? "'" + v : v;
    });
  });
  const anteriores = sheet.getLastRow() - 1;
  if (filas.length > 0) {
    const faltan = filas.length + 1 - sheet.getMaxRows();
    if (faltan > 0) sheet.insertRowsAfter(sheet.getMaxRows(), faltan);
    sheet.getRange(2, 1, filas.length, headers.length).setValues(filas);
    ['monto', 'montototal', 'saldopendiente'].forEach(function(m) {
      const i = headers.indexOf(m);
      if (i >= 0) sheet.getRange(2, i + 1, filas.length, 1).setNumberFormat('$#,##0.00');
    });
  }
  if (anteriores > filas.length) {
    sheet.getRange(filas.length + 2, 1, anteriores - filas.length, headers.length).clearContent();
  }
  if (sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).length === 0) {
    sheet.protect().setDescription('Copia de la app: los cambios se pierden').setWarningOnly(true);
  }
}
// La app original manda Gastos e Ingresos sin ID en values, y el ID aparte. Si la hoja
// tiene columna ID se agrega adelante, para que nada quede corrido.
function prepararFila(sheet, body) {
  const headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
  const row = body.values.slice();
  if (body.sheet !== 'Prestamos' && headers[0] === 'ID' && body.id) row.unshift(body.id);
  ['Monto', 'Monto Total', 'Saldo Pendiente'].forEach(function(nombre) {
    const i = headers.indexOf(nombre);
    if (i >= 0 && row[i] !== '' && !isNaN(Number(row[i]))) row[i] = Number(row[i]);
  });
  return row;
}
// Las planillas configuradas en español separan los argumentos con punto y coma.
function ponerFormula(celda, formula) {
  celda.setFormula(formula);
  SpreadsheetApp.flush();
  if (celda.getDisplayValue() === '#ERROR!') celda.setFormula(formula.replace(/,/g, ';'));
}
function jsonResponse(d) { return ContentService.createTextOutput(JSON.stringify(d)).setMimeType(ContentService.MimeType.JSON); }
function inicializarEstructuraCompleta() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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
  let dashboard = ss.getSheetByName('📊 Resumen');
  if (!dashboard) {
    dashboard = ss.insertSheet('📊 Resumen', 0);
    dashboard.setTabColor('#2563eb');
    dashboard.getRange('A1:B1').merge().setValue('📊 PANEL DE CONTROL - FINANZAS').setFontWeight('bold').setFontSize(13).setFontColor('#ffffff').setBackground('#1e3a8a').setHorizontalAlignment('center');
    dashboard.getRange('A3:B3').setValues([['MÉTRICA', 'TOTAL ($)']]).setFontWeight('bold').setBackground('#334155').setFontColor('#ffffff');
    dashboard.getRange('A4:A7').setValues([['💰 Total Ingresos'], ['💸 Total Gastos'], ['🟢 Me deben (Presté)'], ['🔴 Yo debo (Prestaron)']]);
    ponerFormula(dashboard.getRange('B4'), '=IFERROR(SUM(Ingresos!E2:E), 0)');
    ponerFormula(dashboard.getRange('B5'), '=IFERROR(SUM(Gastos!E2:E), 0)');
    ponerFormula(dashboard.getRange('B6'), '=IFERROR(SUMIFS(Prestamos!G2:G, Prestamos!C2:C, "*Dado*"), 0)');
    ponerFormula(dashboard.getRange('B7'), '=IFERROR(SUMIFS(Prestamos!G2:G, Prestamos!C2:C, "*Recibido*"), 0)');
    dashboard.getRange('A4:B7').setFontSize(11);
    dashboard.getRange('A9:B9').setValues([['💵 DISPONIBLE NETO', '=B4-B5+B6-B7']]).setFontWeight('bold').setFontSize(12).setBackground('#052e16').setFontColor('#4ade80');
    dashboard.getRange('B4:B9').setNumberFormat('$#,##0.00');
    dashboard.setColumnWidth(1, 240);
    dashboard.setColumnWidth(2, 160);
  }
}
