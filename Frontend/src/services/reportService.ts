import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// Interface comum de metadados para emissão
export interface ReportMetadata {
  title: string;
  subTitle?: string;
  currentUser?: { name: string; email?: string } | null;
  filtersSummary?: string;
  totalRecords: number;
}

// Carregador seguro da logo institucional (PNG da pasta public/ ou fallback)
export async function getCompanyLogoBase64(): Promise<{ data: string; width: number; height: number } | null> {
  const candidateUrls = ["/Logo-serrana.png", "/logo-serrana.png", "/logo.png", "/Logo.png"];

  for (const src of candidateUrls) {
    const loaded = await new Promise<{ data: string; width: number; height: number } | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.src = src;
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          const naturalWidth = img.naturalWidth || img.width || 200;
          const naturalHeight = img.naturalHeight || img.height || 60;
          canvas.width = naturalWidth;
          canvas.height = naturalHeight;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            const dataURL = canvas.toDataURL("image/png");
            resolve({ data: dataURL, width: naturalWidth, height: naturalHeight });
            return;
          }
        } catch (err) {
          console.warn("Erro ao converter logo:", err);
        }
        resolve(null);
      };
      img.onerror = () => resolve(null);
    });

    if (loaded) return loaded;
  }

  return null;
}

// Download nativo no navegador sem dependências extras
function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Cabeçalho institucional formal para PDF
function renderPdfHeader(
  doc: jsPDF,
  meta: ReportMetadata,
  logoObj: { data: string; width: number; height: number } | null
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  let startY = 14;

  // Faixa superior com acento sutil
  doc.setFillColor(30, 58, 138); // Azul Marinho Corporativo (#1e3a8a)
  doc.rect(0, 0, pageWidth, 4, "F");

  // Logo ou Emblema proporcional
  let textStartX = 62;
  if (logoObj) {
    try {
      const maxW = 44;
      const maxH = 16;
      const ratio = Math.min(maxW / logoObj.width, maxH / logoObj.height);
      const w = logoObj.width * ratio;
      const h = logoObj.height * ratio;
      const yOffset = startY + (maxH - h) / 2;
      doc.addImage(logoObj.data, "PNG", 14, yOffset, w, h);
      textStartX = Math.max(textStartX, 14 + w + 4);
    } catch {
      renderFallbackLogo(doc, 14, startY);
    }
  } else {
    renderFallbackLogo(doc, 14, startY);
  }

  // Título Institucional e da TI
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(30, 41, 59); // Slate-800
  doc.text("SERRANA DISTRIBUIDORA", textStartX, startY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // Slate-500
  doc.text("DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO (TI)", textStartX, startY + 10);

  // Título do Relatório
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42); // Slate-900
  doc.text(meta.title.toUpperCase(), textStartX, startY + 16);

  // Bloco de Metadados de Emissão (Direita)
  const now = new Date();
  const dateStr = format(now, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const emitterStr = meta.currentUser?.name || "Operador SCTI";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emissão: ${dateStr}`, pageWidth - 14, startY + 5, { align: "right" });
  doc.text(`Emitido por: ${emitterStr}`, pageWidth - 14, startY + 10, { align: "right" });
  doc.text(`Total de Registros: ${meta.totalRecords}`, pageWidth - 14, startY + 15, { align: "right" });

  // Linha divisória fina
  const lineY = startY + 20;
  doc.setDrawColor(226, 232, 240); // Slate-200
  doc.setLineWidth(0.5);
  doc.line(14, lineY, pageWidth - 14, lineY);

  // Barra de Filtros Aplicados
  let currentY = lineY + 5;
  if (meta.filtersSummary) {
    doc.setFillColor(248, 250, 252); // Slate-50
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, 8, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Filtros Aplicados:", 18, currentY + 5.2);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    doc.text(meta.filtersSummary, 44, currentY + 5.2);

    currentY += 12;
  } else {
    currentY += 4;
  }

  return currentY;
}

// Fallback visual de logotipo se a imagem física não estiver na pasta
function renderFallbackLogo(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(30, 58, 138); // Azul escuro
  doc.roundedRect(x, y, 36, 14, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text("SERRANA", x + 18, y + 6.5, { align: "center" });
  doc.setFontSize(6);
  doc.text("DISTRIBUIDORA", x + 18, y + 10.5, { align: "center" });
}

// Rodapé corporativo com numeração automática de páginas
function setupPdfFooter(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // Slate-400
    doc.text(
      "SCTI 2 - Sistema de Controle de TI | Serrana Distribuidora - Uso Interno e Confidencial",
      14,
      pageHeight - 7
    );
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 7, { align: "right" });
  }
}

// ==========================================
// 1. RELATÓRIO DE INVENTÁRIO GERAL & CUSTÓDIA
// ==========================================

export interface ExportInventoryParams {
  items: any[];
  allocations?: any[];
  includeCustody?: boolean;
  filtersSummary?: string;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
}

export async function exportInventoryReport(params: ExportInventoryParams) {
  const { items, allocations = [], includeCustody = false, filtersSummary, currentUser, format: fileFormat } = params;
  const title = includeCustody ? "Relatório de Inventário Geral & Custódia" : "Relatório de Inventário Geral de TI";
  const now = new Date();
  const filenameDate = format(now, "yyyy-MM-dd_HHmm");

  if (fileFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logoObj = await getCompanyLogoBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: items.length,
      },
      logoObj
    );

    // Tabela 1: Estoque Consolidado
    const head = [["Código / Item", "Categoria", "Disponível", "Avariado", "Em Uso", "Estoque Total"]];
    const body = items.map((item) => {
      const total = (item.qtyAvailable || 0) + (item.qtyDefective || 0) + (item.qtyInUse || 0);
      return [
        item.name,
        item.category?.name || "Sem categoria",
        String(item.qtyAvailable || 0),
        String(item.qtyDefective || 0),
        String(item.qtyInUse || 0),
        String(total),
      ];
    });

    autoTable(doc, {
      startY,
      head,
      body,
      theme: "striped",
      headStyles: {
        fillColor: [30, 41, 59], // Slate-800
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 42 },
        2: { halign: "center", cellWidth: 20 },
        3: { halign: "center", cellWidth: 20 },
        4: { halign: "center", cellWidth: 20 },
        5: { halign: "center", fontStyle: "bold", cellWidth: 24 },
      },
      margin: { left: 14, right: 14 },
    });

    // Se solicitado detalhamento de custódia
    if (includeCustody && allocations.length > 0) {
      let finalY = (doc as any).lastAutoTable.finalY + 10;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (finalY > pageHeight - 40) {
        doc.addPage();
        finalY = 16;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text("Detalhamento Nominal de Custódia (Itens em Uso)", 14, finalY);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Total de alocações ativas no momento: ${allocations.filter((a) => !a.isFullyReturned).length}`,
        14,
        finalY + 4
      );

      const activeAllocations = allocations.filter((a) => !a.isFullyReturned);
      const custodyHead = [["Item", "Com quem está (Destinatário)", "Filial", "Qtd", "Data Saída", "Entregue por"]];
      const custodyBody = activeAllocations.map((a) => [
        a.item?.name || "Item",
        a.recipient,
        a.branch?.name || "Não definida",
        String(a.quantity - (a.returnedQuantity || 0)),
        a.checkoutDate ? format(new Date(a.checkoutDate), "dd/MM/yyyy") : "-",
        a.user?.name || "Sistema",
      ]);

      autoTable(doc, {
        startY: finalY + 6,
        head: custodyHead,
        body: custodyBody.length > 0 ? custodyBody : [["Nenhum item sob custódia no momento.", "", "", "", "", ""]],
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: 255,
          fontStyle: "bold",
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [51, 65, 85],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: "auto" },
          1: { cellWidth: 46 },
          2: { cellWidth: 30 },
          3: { halign: "center", cellWidth: 14 },
          4: { halign: "center", cellWidth: 22 },
          5: { cellWidth: 26 },
        },
        margin: { left: 14, right: 14 },
      });
    }

    setupPdfFooter(doc);
    doc.save(`Relatorio_Inventario_${filenameDate}.pdf`);
    return;
  }

  // GERAÇÃO EM EXCEL (.xlsx)
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || "SCTI 2";
  workbook.created = new Date();

  // Aba 1: Estoque Consolidado
  const sheet1 = workbook.addWorksheet("Estoque Geral", {
    views: [{ showGridLines: true }],
  });

  // Banner Corporativo
  sheet1.mergeCells("A1:F1");
  const titleCell = sheet1.getCell("A1");
  titleCell.value = "SERRANA DISTRIBUIDORA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet1.getRow(1).height = 28;

  sheet1.mergeCells("A2:F2");
  const subCell = sheet1.getCell("A2");
  subCell.value = `${title.toUpperCase()} (Emissão: ${format(now, "dd/MM/yyyy HH:mm")})`;
  subCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF334155" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet1.getRow(2).height = 22;

  if (filtersSummary) {
    sheet1.mergeCells("A3:F3");
    const filterCell = sheet1.getCell("A3");
    filterCell.value = `Filtros Aplicados: ${filtersSummary} | Emitido por: ${currentUser?.name || "Operador"}`;
    filterCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF64748B" } };
    sheet1.getRow(3).height = 18;
  }

  // Linha 5: Cabeçalhos da Tabela
  const headerRow = sheet1.getRow(filtersSummary ? 5 : 4);
  headerRow.values = [
    "Item / Equipamento",
    "Categoria",
    "Qtd Disponível",
    "Qtd com Avaria",
    "Qtd em Uso",
    "Estoque Total",
  ];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(2).alignment = { vertical: "middle", horizontal: "left" };

  // Dados dos itens
  items.forEach((item) => {
    const total = (item.qtyAvailable || 0) + (item.qtyDefective || 0) + (item.qtyInUse || 0);
    const row = sheet1.addRow([
      item.name,
      item.category?.name || "Sem categoria",
      item.qtyAvailable || 0,
      item.qtyDefective || 0,
      item.qtyInUse || 0,
      total,
    ]);
    row.height = 20;
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(5).alignment = { horizontal: "center" };
    row.getCell(6).alignment = { horizontal: "center" };
    row.getCell(6).font = { bold: true };
  });

  // Largura automática das colunas
  sheet1.columns = [
    { width: 36 },
    { width: 24 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  // Aba 2 (Opcional): Custódia Detalhada
  if (includeCustody && allocations.length > 0) {
    const sheet2 = workbook.addWorksheet("Custódia Detalhada", {
      views: [{ showGridLines: true }],
    });

    sheet2.mergeCells("A1:G1");
    const titleCell2 = sheet2.getCell("A1");
    titleCell2.value = "SERRANA DISTRIBUIDORA - DETALHAMENTO DE ITENS SOB CUSTÓDIA / USO";
    titleCell2.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    titleCell2.alignment = { vertical: "middle", horizontal: "center" };
    sheet2.getRow(1).height = 28;

    const headerRow2 = sheet2.getRow(3);
    headerRow2.values = [
      "Item",
      "Categoria",
      "Com quem está (Destinatário)",
      "Filial",
      "Quantidade",
      "Data da Saída",
      "Entregue por",
    ];
    headerRow2.height = 24;
    headerRow2.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });
    headerRow2.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
    headerRow2.getCell(3).alignment = { vertical: "middle", horizontal: "left" };

    const activeAllocations = allocations.filter((a) => !a.isFullyReturned);
    activeAllocations.forEach((a) => {
      const row = sheet2.addRow([
        a.item?.name || "Item",
        a.item?.category?.name || "Sem categoria",
        a.recipient,
        a.branch?.name || "Não definida",
        a.quantity - (a.returnedQuantity || 0),
        a.checkoutDate ? format(new Date(a.checkoutDate), "dd/MM/yyyy") : "-",
        a.user?.name || "Sistema",
      ]);
      row.height = 20;
      row.getCell(5).alignment = { horizontal: "center" };
      row.getCell(6).alignment = { horizontal: "center" };
    });

    sheet2.columns = [
      { width: 34 },
      { width: 22 },
      { width: 30 },
      { width: 22 },
      { width: 14 },
      { width: 16 },
      { width: 22 },
    ];
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Inventario_${filenameDate}.xlsx`
  );
}

// ==========================================
// 2. RELATÓRIO DE CELULARES & TABLETS
// ==========================================

export interface ExportMobilesParams {
  mobiles: any[];
  filtersSummary?: string;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
}

export async function exportMobilesReport(params: ExportMobilesParams) {
  const { mobiles, filtersSummary, currentUser, format: fileFormat } = params;
  const title = "Relatório de Celulares e Tablets da TI";
  const now = new Date();
  const filenameDate = format(now, "yyyy-MM-dd_HHmm");

  if (fileFormat === "pdf") {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logoObj = await getCompanyLogoBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: mobiles.length,
      },
      logoObj
    );

    const head = [["Modelo / Aparelho", "Tipo", "Usuário / Colaborador", "Linha / Telefone", "RCA", "E-mail", "Filial", "Situação"]];
    const body = mobiles.map((m) => [
      m.name,
      m.type === "TABLET" ? "Tablet" : "Celular",
      m.userName || "-",
      m.number || "-",
      m.rca || "-",
      m.email || "-",
      m.branch?.name || "Não definida",
      m.isDefective ? "Com Avaria" : "Normal / Operacional",
    ]);

    autoTable(doc, {
      startY,
      head,
      body: body.length > 0 ? body : [["Nenhum celular ou tablet encontrado para os filtros selecionados.", "", "", "", "", "", "", ""]],
      theme: "striped",
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 42 },
        1: { cellWidth: 20, halign: "center" },
        2: { cellWidth: 42 },
        3: { cellWidth: 28, halign: "center" },
        4: { cellWidth: 16, halign: "center" },
        5: { cellWidth: 48 },
        6: { cellWidth: 36 },
        7: { cellWidth: 32, halign: "center" },
      },
      margin: { left: 14, right: 14 },
    });

    setupPdfFooter(doc);
    doc.save(`Relatorio_Celulares_Tablets_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || "SCTI 2";
  const sheet = workbook.addWorksheet("Celulares e Tablets", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:H1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "SERRANA DISTRIBUIDORA - CONTROLE DE CELULARES & TABLETS";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:H2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Relatório Emitido em: ${format(now, "dd/MM/yyyy HH:mm")} | Filtros: ${filtersSummary || "Todos os registros"} | Emitido por: ${currentUser?.name || "Operador"}`;
  subCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF475569" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  const headerRow = sheet.getRow(4);
  headerRow.values = [
    "Modelo / Identificação",
    "Tipo",
    "Usuário / Colaborador",
    "Linha / Telefone",
    "RCA",
    "E-mail",
    "Filial",
    "Situação",
  ];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(3).alignment = { vertical: "middle", horizontal: "left" };

  mobiles.forEach((m) => {
    const row = sheet.addRow([
      m.name,
      m.type === "TABLET" ? "Tablet" : "Celular",
      m.userName || "-",
      m.number || "-",
      m.rca || "-",
      m.email || "-",
      m.branch?.name || "Não definida",
      m.isDefective ? "Com Avaria" : "Normal",
    ]);
    row.height = 20;
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(5).alignment = { horizontal: "center" };
    row.getCell(8).alignment = { horizontal: "center" };
  });

  sheet.columns = [
    { width: 30 },
    { width: 14 },
    { width: 28 },
    { width: 18 },
    { width: 12 },
    { width: 30 },
    { width: 22 },
    { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Celulares_Tablets_${filenameDate}.xlsx`
  );
}

// ==========================================
// 3. RELATÓRIO DE COLETORES DE DADOS
// ==========================================

export interface ExportCollectorsParams {
  collectors: any[];
  filtersSummary?: string;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
}

export async function exportCollectorsReport(params: ExportCollectorsParams) {
  const { collectors, filtersSummary, currentUser, format: fileFormat } = params;
  const title = "Relatório de Coletores de Dados da TI";
  const now = new Date();
  const filenameDate = format(now, "yyyy-MM-dd_HHmm");

  if (fileFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logoObj = await getCompanyLogoBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: collectors.length,
      },
      logoObj
    );

    const head = [["Identificação / Modelo", "Usuário Remoto", "Filial", "E-mail de Acesso", "Situação"]];
    const body = collectors.map((c) => [
      c.name,
      c.remoteUser || "-",
      c.branch?.name || "Não definida",
      c.email || "-",
      c.isDefective ? "Com Avaria" : "Normal / Operacional",
    ]);

    autoTable(doc, {
      startY,
      head,
      body: body.length > 0 ? body : [["Nenhum coletor encontrado para os filtros selecionados.", "", "", "", ""]],
      theme: "striped",
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 38 },
        2: { cellWidth: 34 },
        3: { cellWidth: 44 },
        4: { cellWidth: 30, halign: "center" },
      },
      margin: { left: 14, right: 14 },
    });

    setupPdfFooter(doc);
    doc.save(`Relatorio_Coletores_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || "SCTI 2";
  const sheet = workbook.addWorksheet("Coletores", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:E1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "SERRANA DISTRIBUIDORA - CONTROLE DE COLETORES DE DADOS";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:E2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Relatório Emitido em: ${format(now, "dd/MM/yyyy HH:mm")} | Filtros: ${filtersSummary || "Todos os registros"} | Emitido por: ${currentUser?.name || "Operador"}`;
  subCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF475569" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  const headerRow = sheet.getRow(4);
  headerRow.values = ["Identificação / Modelo", "Usuário Remoto", "Filial", "E-mail de Acesso", "Situação"];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };

  collectors.forEach((c) => {
    const row = sheet.addRow([
      c.name,
      c.remoteUser || "-",
      c.branch?.name || "Não definida",
      c.email || "-",
      c.isDefective ? "Com Avaria" : "Normal",
    ]);
    row.height = 20;
    row.getCell(5).alignment = { horizontal: "center" };
  });

  sheet.columns = [
    { width: 34 },
    { width: 28 },
    { width: 24 },
    { width: 30 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Coletores_${filenameDate}.xlsx`
  );
}

// ==========================================
// 4. RELATÓRIO DE COMPUTADORES & NOTEBOOKS
// ==========================================

export interface ExportNotebooksParams {
  notebooks: any[];
  filtersSummary?: string;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
}

export async function exportNotebooksReport(params: ExportNotebooksParams) {
  const { notebooks, filtersSummary, currentUser, format: fileFormat } = params;
  const title = "Relatório de Computadores e Notebooks da TI";
  const now = new Date();
  const filenameDate = format(now, "yyyy-MM-dd_HHmm");

  if (fileFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logoObj = await getCompanyLogoBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: notebooks.length,
      },
      logoObj
    );

    const head = [["Identificação / Modelo", "Tipo", "Usuário / Setor", "Filial", "Situação", "Observações"]];
    const body = notebooks.map((n) => [
      n.name,
      n.type === "PC" ? "Computador (PC)" : "Notebook",
      n.userName || "-",
      n.branch?.name || "Não definida",
      n.isDefective ? "Com Avaria" : "Normal / Operacional",
      n.notes || "-",
    ]);

    autoTable(doc, {
      startY,
      head,
      body: body.length > 0 ? body : [["Nenhum computador ou notebook encontrado para os filtros selecionados.", "", "", "", "", ""]],
      theme: "striped",
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 38 },
        1: { cellWidth: 26, halign: "center" },
        2: { cellWidth: 34 },
        3: { cellWidth: 26 },
        4: { cellWidth: 24, halign: "center" },
        5: { cellWidth: "auto" },
      },
      margin: { left: 14, right: 14 },
    });

    setupPdfFooter(doc);
    doc.save(`Relatorio_Computadores_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || "SCTI 2";
  const sheet = workbook.addWorksheet("Computadores", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:F1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "SERRANA DISTRIBUIDORA - CONTROLE DE COMPUTADORES & NOTEBOOKS";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:F2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Relatório Emitido em: ${format(now, "dd/MM/yyyy HH:mm")} | Filtros: ${filtersSummary || "Todos os registros"} | Emitido por: ${currentUser?.name || "Operador"}`;
  subCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF475569" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  const headerRow = sheet.getRow(4);
  headerRow.values = ["Identificação / Modelo", "Tipo", "Usuário / Setor", "Filial", "Situação", "Observações"];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(3).alignment = { vertical: "middle", horizontal: "left" };

  notebooks.forEach((n) => {
    const row = sheet.addRow([
      n.name,
      n.type === "PC" ? "Computador (PC)" : "Notebook",
      n.userName || "-",
      n.branch?.name || "Não definida",
      n.isDefective ? "Com Avaria" : "Normal",
      n.notes || "-",
    ]);
    row.height = 20;
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(5).alignment = { horizontal: "center" };
  });

  sheet.columns = [
    { width: 32 },
    { width: 18 },
    { width: 28 },
    { width: 24 },
    { width: 16 },
    { width: 36 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Computadores_${filenameDate}.xlsx`
  );
}
