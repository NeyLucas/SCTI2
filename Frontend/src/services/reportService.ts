import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { api } from "@/lib/api";
import { Contract } from "./contractService";
import { maskCurrency } from "@/lib/masks";

// Cache em memória para o nome do sistema configurado na aba 'Identidade'
let cachedSystemName: string | null = null;

export async function getSystemName(forceRefresh = false): Promise<string> {
  if (cachedSystemName && !forceRefresh) return cachedSystemName;
  try {
    const res = await api.get('/settings?keys=COMPANY_NAME');
    if (Array.isArray(res.data)) {
      const found = res.data.find((s: any) => s.key === 'COMPANY_NAME');
      if (found && found.value && typeof found.value === 'string' && found.value.trim()) {
        cachedSystemName = found.value.trim();
        return cachedSystemName;
      }
    }
  } catch (err) {
    console.warn("Erro ao buscar COMPANY_NAME nas configurações:", err);
  }
  return "SCTI - Serrana";
}

// Interface comum de metadados para emissão
export interface ReportMetadata {
  title: string;
  subTitle?: string;
  currentUser?: { name: string; email?: string } | null;
  filtersSummary?: string;
  totalRecords: number;
}

export interface LogoImage {
  data: string;
  width: number;
  height: number;
}

export interface GroupLogos {
  serrana: LogoImage | null;
  decvet: LogoImage | null;
  thenda: LogoImage | null;
}

let cachedGroupLogos: GroupLogos | null = null;

async function loadSingleLogo(candidates: string[]): Promise<LogoImage | null> {
  for (const src of candidates) {
    const loaded = await new Promise<LogoImage | null>((resolve) => {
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

// Carregador seguro das 3 logos das empresas do Grupo Serrana (Serrana, Decvet e Thenda)
export async function getGroupLogosBase64(forceRefresh = false): Promise<GroupLogos> {
  if (cachedGroupLogos && !forceRefresh) return cachedGroupLogos;

  const [serrana, decvet, thenda] = await Promise.all([
    loadSingleLogo(["/Logo-serrana.png", "/logo-serrana.png", "/logo.png", "/Logo.png"]),
    loadSingleLogo(["/LOGO-DECVET.png", "/logo-decvet.png", "/LOGO-DECVET.PNG"]),
    loadSingleLogo(["/LOGO-THENDA.png", "/logo-thenda.png", "/LOGO-THENDA.PNG"]),
  ]);

  cachedGroupLogos = { serrana, decvet, thenda };
  return cachedGroupLogos;
}

// Compatibilidade retroativa
export async function getCompanyLogoBase64(): Promise<LogoImage | null> {
  const logos = await getGroupLogosBase64();
  return logos.serrana || logos.decvet || logos.thenda;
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

// Renderizador unificado das 3 logos institucionais com divisores elegantes
function renderGroupLogos(
  doc: jsPDF,
  logos: GroupLogos,
  startX: number,
  startY: number,
  targetHeight = 9.5
): { endX: number; height: number } {
  let currentX = startX;
  const items: { logo: LogoImage; name: string }[] = [];
  if (logos.serrana) items.push({ logo: logos.serrana, name: "SERRANA" });
  if (logos.decvet) items.push({ logo: logos.decvet, name: "DECVET" });
  if (logos.thenda) items.push({ logo: logos.thenda, name: "THENDA" });

  if (items.length === 0) {
    renderFallbackLogo(doc, startX, startY);
    return { endX: startX + 42, height: targetHeight };
  }

  items.forEach((item, index) => {
    const { logo } = item;
    let h = targetHeight;
    const ratio = logo.width / logo.height;
    if (ratio > 3.2) {
      h = targetHeight * 0.72;
    }
    const w = h * ratio;
    const yOffset = startY + (targetHeight - h) / 2;

    try {
      doc.addImage(logo.data, "PNG", currentX, yOffset, w, h);
    } catch (e) {
      console.warn("Erro ao renderizar logo no PDF:", e);
    }

    currentX += w;

    if (index < items.length - 1) {
      currentX += 3;
      doc.setDrawColor(203, 213, 225); // Slate-300
      doc.setLineWidth(0.4);
      doc.line(currentX, startY + 1, currentX, startY + targetHeight - 1);
      currentX += 3;
    }
  });

  return { endX: currentX, height: targetHeight };
}

// Cabeçalho institucional formal para PDF com os 3 logos do Grupo Serrana
function renderPdfHeader(
  doc: jsPDF,
  meta: ReportMetadata,
  logos: GroupLogos
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const startY = 10;

  // Faixa superior azul corporativo (#1e3a8a)
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, pageWidth, 4, "F");

  // Renderizar as 3 logos na esquerda
  renderGroupLogos(doc, logos, 14, startY, 9.5);

  // Bloco de Metadados de Emissão (Direita)
  const now = new Date();
  const dateStr = format(now, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const emitterStr = meta.currentUser?.name || "Operador SCTI";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emissão: ${dateStr}`, pageWidth - 14, startY + 2.5, { align: "right" });
  doc.text(`Emitido por: ${emitterStr}`, pageWidth - 14, startY + 6, { align: "right" });
  doc.text(`Total de Registros: ${meta.totalRecords}`, pageWidth - 14, startY + 9.5, { align: "right" });

  // Título Institucional e da TI
  const titleY = startY + 13.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59); // Slate-800
  doc.text("GRUPO SERRANA", 14, titleY);

  const groupWidth = doc.getTextWidth("GRUPO SERRANA");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139); // Slate-500
  doc.text("  •  DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO (TI)", 14 + groupWidth, titleY);

  // Título do Relatório
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42); // Slate-900
  doc.text(meta.title.toUpperCase(), 14, titleY + 5.5);

  // Linha divisória fina
  const lineY = titleY + 9.5;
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
  doc.roundedRect(x, y, 42, 12, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("GRUPO SERRANA", x + 21, y + 7.5, { align: "center" });
}

// Rodapé corporativo com numeração automática de páginas
function setupPdfFooter(doc: jsPDF, systemName = "SCTI - Serrana") {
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
      `${systemName} | Grupo Serrana - Uso Interno e Confidencial`,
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
  const { items, allocations = [], includeCustody = false, filtersSummary, currentUser, format: exportFormat } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = includeCustody ? "Relatório de Inventário Geral & Custódia" : "Relatório de Inventário Geral de TI";
  const now = new Date();

  if (exportFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: items.length,
      },
      logos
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
      const isAllocationActive = (a: any) => {
        if (a.status === 'RETURNED') return false;
        const pendingQty = Number(a.quantity) - Number(a.returnedQuantity || 0);
        return pendingQty > 0;
      };

      const targetItemIds = new Set(items.map((i) => i.id));
      const activeAllocations = allocations.filter((a) => {
        const itemMatches = a.itemId ? targetItemIds.has(a.itemId) : (a.item?.id ? targetItemIds.has(a.item.id) : true);
        return isAllocationActive(a) && itemMatches;
      });

      doc.text(
        `Total de alocações ativas no momento: ${activeAllocations.length}`,
        14,
        finalY + 4
      );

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

    setupPdfFooter(doc, systemName);
    doc.save(`Relatorio_Inventario_${filenameDate}.pdf`);
    return;
  }

  // GERAÇÃO EM EXCEL (.xlsx)
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  workbook.created = new Date();

  // Aba 1: Estoque Consolidado
  const sheet1 = workbook.addWorksheet("Estoque Geral", {
    views: [{ showGridLines: true }],
  });

  // Banner Corporativo
  sheet1.mergeCells("A1:F1");
  const titleCell = sheet1.getCell("A1");
  titleCell.value = "GRUPO SERRANA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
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
    titleCell2.value = "GRUPO SERRANA - DETALHAMENTO DE ITENS SOB CUSTÓDIA / USO";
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

    const isAllocationActive = (a: any) => {
      if (a.status === 'RETURNED') return false;
      const pendingQty = Number(a.quantity) - Number(a.returnedQuantity || 0);
      return pendingQty > 0;
    };

    const targetItemIds = new Set(items.map((i) => i.id));
    const activeAllocations = allocations.filter((a) => {
      const itemMatches = a.itemId ? targetItemIds.has(a.itemId) : (a.item?.id ? targetItemIds.has(a.item.id) : true);
      return isAllocationActive(a) && itemMatches;
    });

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
  const { mobiles, filtersSummary, currentUser, format: exportFormat } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Celulares e Tablets da TI";
  const now = new Date();

  if (exportFormat === "pdf") {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: mobiles.length,
      },
      logos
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
      body: body.length > 0 ? body : [["Nenhum celular ou tablet encontrado para los filtros selecionados.", "", "", "", "", "", "", ""]],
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

    setupPdfFooter(doc, systemName);
    doc.save(`Relatorio_Celulares_Tablets_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  const sheet = workbook.addWorksheet("Celulares e Tablets", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:H1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - CONTROLE DE CELULARES & TABLETS";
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
  const { collectors, filtersSummary, currentUser, format: exportFormat } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Coletores de Dados da TI";
  const now = new Date();

  if (exportFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: collectors.length,
      },
      logos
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

    setupPdfFooter(doc, systemName);
    doc.save(`Relatorio_Coletores_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  const sheet = workbook.addWorksheet("Coletores", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:E1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - CONTROLE DE COLETORES DE DADOS";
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
  const { notebooks, filtersSummary, currentUser, format: exportFormat } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Computadores e Notebooks da TI";
  const now = new Date();

  if (exportFormat === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: notebooks.length,
      },
      logos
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

    setupPdfFooter(doc, systemName);
    doc.save(`Relatorio_Computadores_${filenameDate}.pdf`);
    return;
  }

  // EXCEL
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  const sheet = workbook.addWorksheet("Computadores", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:F1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - CONTROLE DE COMPUTADORES & NOTEBOOKS";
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

// =========================================================================
// GERAÇÃO DE TERMO DE RESPONSABILIDADE (STRS / SCTI)
// =========================================================================

export async function generateResponsibilityTermPdf(term: any) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const [logos, systemName] = await Promise.all([
    getGroupLogosBase64(),
    getSystemName()
  ]);

  // 1. Faixa Superior Azul Corporativa
  doc.setFillColor(30, 58, 138); // #1e3a8a
  doc.rect(0, 0, pageWidth, 4, "F");

  // 2. Cabeçalho Institucional
  const startY = 10;

  // Renderizar as 3 logos na esquerda
  renderGroupLogos(doc, logos, margin, startY, 9.5);

  // Helper para parser seguro de data sem recuo de fuso horário
  const parseTermDate = (d: any): Date => {
    if (!d) return new Date();
    if (d instanceof Date) return d;
    const str = String(d).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, day] = str.split('-').map(Number);
      return new Date(y, m - 1, day, 12, 0, 0);
    }
    if (/^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) {
      const [y, m, day] = str.substring(0, 10).split('-').map(Number);
      return new Date(y, m - 1, day, 12, 0, 0);
    }
    const parsed = new Date(str);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  };

  const isReturned = term.status === "RETURNED";
  let headerDate: Date;
  if (isReturned) {
    headerDate = term.returnDate ? parseTermDate(term.returnDate) : (term.updatedAt ? new Date(term.updatedAt) : new Date());
  } else if (term.updatedAt && term.createdAt && Math.abs(new Date(term.updatedAt).getTime() - new Date(term.createdAt).getTime()) > 2000) {
    headerDate = new Date(term.updatedAt);
  } else if (term.createdAt) {
    headerDate = new Date(term.createdAt);
  } else {
    headerDate = term.deliveryDate ? parseTermDate(term.deliveryDate) : new Date();
  }
  const dateStr = format(headerDate, "dd/MM/yyyy HH:mm", { locale: ptBR });
  const authCodeStr = term.authCode || `SCTI-TR-${term.termNumber || "0001"}`;

  // Metadados à Direita
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 58, 138);
  doc.text(authCodeStr, pageWidth - margin, startY + 3.5, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Data: ${dateStr}`, pageWidth - margin, startY + 8, { align: "right" });

  // Título e Identidade
  const titleY = startY + 13.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59); // Slate-800
  doc.text("GRUPO SERRANA", margin, titleY);

  const groupWidth = doc.getTextWidth("GRUPO SERRANA");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // Slate-500
  doc.text("  •  DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO (TI)", margin + groupWidth, titleY);

  // Título do Termo
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42); // Slate-900
  const docTitle = isReturned
    ? "TERMO DE RESPONSABILIDADE - DEVOLUÇÃO DE EQUIPAMENTO"
    : "TERMO DE RESPONSABILIDADE E ENTREGA DE EQUIPAMENTO";
  doc.text(docTitle, margin, titleY + 5);

  // Linha Divisória
  let currentY = titleY + 8.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, currentY, pageWidth - margin, currentY);
  currentY += 4;

  // Helper para formatar CPF
  const formatCpf = (cpf?: string) => {
    if (!cpf) return "-";
    const c = cpf.replace(/\D/g, "");
    if (c.length === 11) return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    return cpf;
  };

  // Helper para formatar Moeda
  const formatCurrency = (val?: number | null) => {
    if (val === null || val === undefined || isNaN(Number(val))) return "Não informado";
    return Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  // Helper de Cabeçalho de Seção
  const renderSectionHeader = (title: string, y: number) => {
    doc.setFillColor(241, 245, 249); // Slate-100
    doc.roundedRect(margin, y, contentWidth, 6, 1, 1, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 58, 138);
    doc.text(title, margin + 3, y + 4.2);
    return y + 8;
  };

  // 3. Seção 1: Identificação do Colaborador (Recebedor)
  currentY = renderSectionHeader("1. IDENTIFICAÇÃO DO COLABORADOR (RECEBEDOR)", currentY);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 32 },
      1: { cellWidth: 64 },
      2: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 30 },
      3: { cellWidth: 56 },
    },
    body: [
      ["Nome Completo:", term.recipientName || "-", "CPF:", formatCpf(term.recipientCpf)],
      ["Cargo / Função:", term.recipientRole || "Não informado", "Filial:", term.branch?.name || "Geral"],
      ["E-mail:", term.recipientEmail || "-", "Telefone / Contato:", term.recipientPhone || "-"],
    ],
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // 4. Seção 2: Especificação do Equipamento
  currentY = renderSectionHeader("2. ESPECIFICAÇÃO DO EQUIPAMENTO", currentY);

  const rawValue = term.deviceValue !== undefined && term.deviceValue !== null ? term.deviceValue : null;
  const formattedValue = formatCurrency(rawValue);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 32 },
      1: { cellWidth: 64 },
      2: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 30 },
      3: { cellWidth: 56 },
    },
    body: [
      ["Categoria:", term.category || "Equipamento", "Marca / Modelo:", term.deviceName || "-"],
      ["Nº Série / IMEI:", term.serialOrImei || "-", "Valor Estimado:", formattedValue],
      ["Condição Entrega:", term.deliveryCondition || "Bom estado", "Linha / Chip:", term.chipNumber || "Nenhum"],
      ["E-mail Aparelho:", term.deviceEmail || "-", "Status Posse:", isReturned ? (term.returnCondition || "Devolvido") : "Em posse / Ativo"],
    ],
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // 5. Seção 3: Acessórios Inclusos e Prazos
  currentY = renderSectionHeader("3. ACESSÓRIOS INCLUSOS E PRAZOS", currentY);

  const accessoriesList = Array.isArray(term.accessories) && term.accessories.length > 0 
    ? term.accessories.join("   •   ") 
    : "Nenhum acessório adicional registrado";

  const deliveryDateObj = term.deliveryDate ? parseTermDate(term.deliveryDate) : (term.createdAt ? new Date(term.createdAt) : new Date());
  const deliveryDateStr = format(deliveryDateObj, "dd/MM/yyyy", { locale: ptBR });

  let returnFieldStr: string;
  if (isReturned) {
    const returnDateObj = term.returnDate ? new Date(term.returnDate) : (term.updatedAt ? new Date(term.updatedAt) : new Date());
    const returnDateStr = format(returnDateObj, "dd/MM/yyyy HH:mm", { locale: ptBR });
    returnFieldStr = `Data de Devolução: ${returnDateStr} (${term.returnCondition || "Devolvido em bom estado"})`;
  } else {
    const expectedStr = term.expectedReturnDate 
      ? format(parseTermDate(term.expectedReturnDate), "dd/MM/yyyy", { locale: ptBR }) 
      : "Uso contínuo / Indeterminado";
    returnFieldStr = `Previsão de Devolução: ${expectedStr}`;
  }

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 32 },
      1: { cellWidth: contentWidth - 32 },
    },
    body: [
      ["Acessórios:", `•  ${accessoriesList}`],
      ["Prazos / Devolução:", `Data de Entrega: ${deliveryDateStr}    |    ${returnFieldStr}`],
      ["Observações:", term.notes || "Sem observações adicionais."],
    ],
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  // 6. Seção 4: Cláusulas e Compromissos Legais
  currentY = renderSectionHeader("4. CLÁUSULAS E COMPROMISSOS DE RESPONSABILIDADE", currentY);
  currentY += 3.5; // Espaçamento inicial para não colar no título da seção

  const clausulas = [
    "1. Detenção e Uso Exclusivo: O colaborador reconhece que detém apenas a guarda provisória do equipamento, destinado estritamente à execução de suas atividades profissionais corporativas, sendo terminantemente vedado emprestar, alugar ou ceder o bem a terceiros.",
    "2. Guarda, Conservação e Sinistros: O colaborador compromete-se a zelar pela integridade física do bem. Em caso de extravio, furto, roubo ou dano, obriga-se a comunicar formalmente o Departamento de TI de imediato e apresentar boletim de ocorrência quando aplicável.",
    "3. Devolução: Ao término das atividades, alteração de função ou rescisão contratual, o equipamento e todos os seus acessórios deverão ser devolvidos imediatamente à TI em perfeito estado, ressalvado o desgaste natural decorrente do uso regular.",
    "4. Uso de Linha e Recursos: As linhas móveis e conexões corporativas devem ser empregadas exclusivamente para fins de serviço. O tráfego de dados e ligações poderá ser auditado pela empresa.",
    "5. Inspeção e Ressarcimento: O equipamento está sujeito a vistorias e inventários periódicos pela TI. Constatado dano decorrente de dolo ou culpa grave/negligência, o colaborador responderá pelos custos de reparo ou reposição nos termos da legislação vigente.",
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);

  clausulas.forEach((clause) => {
    const lines = doc.splitTextToSize(clause, contentWidth);
    doc.text(lines, margin, currentY);
    currentY += lines.length * 3.3 + 1.2;
  });

  // Declaração de Aceite
  currentY += 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("Declaro estar plenamente ciente e de acordo com todas as disposições e compromissos deste termo.", margin, currentY);
  currentY += 6;

  // 7. Seção 5: Assinaturas (Colaborador + Chancela Digital da TI)
  const boxWidth = (contentWidth - 6) / 2;
  const boxHeight = 28;

  // Box 1 (Esquerda): Assinatura do Colaborador
  doc.setDrawColor(203, 213, 225); // Slate-300
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, currentY, boxWidth, boxHeight, 1.5, 1.5, "D");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("ASSINATURA DO COLABORADOR (RECEBEDOR)", margin + boxWidth / 2, currentY + 5, { align: "center" });

  // Linha para assinatura
  doc.line(margin + 8, currentY + 18, margin + boxWidth - 8, currentY + 18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text((term.recipientName || "Colaborador").toUpperCase(), margin + boxWidth / 2, currentY + 22, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text(`CPF: ${formatCpf(term.recipientCpf)}`, margin + boxWidth / 2, currentY + 25.5, { align: "center" });

  // Box 2 (Direita): Chancela Eletrônica da TI (Sem necessidade de papel/caneta)
  const box2X = margin + boxWidth + 6;
  doc.setFillColor(248, 250, 252); // Slate-50
  doc.roundedRect(box2X, currentY, boxWidth, boxHeight, 1.5, 1.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(30, 58, 138); // Azul Marinho
  doc.text("CHANCELA DE AUTENTICAÇÃO DIGITAL - TI", box2X + boxWidth / 2, currentY + 5, { align: "center" });

  const techName = term.technician?.name || "Equipe de TI";
  const techEmail = term.technician?.email ? `(${term.technician.email})` : "";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Emitido/Atualizado por: ${techName} ${techEmail}`, box2X + 4, currentY + 10.5);
  doc.text(`Data/Hora: ${dateStr}`, box2X + 4, currentY + 14.5);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 138);
  doc.text(`Autenticação: ${authCodeStr}`, box2X + 4, currentY + 19);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text(`Documento emitido eletronicamente via ${systemName}.${isReturned ? " [STATUS: DEVOLVIDO]" : ""}`, box2X + 4, currentY + 23);
  doc.text("Possui fé pública interna e dispensa assinatura física do emissor.", box2X + 4, currentY + 26);

  // Rodapé do documento
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(`${systemName} | Grupo Serrana`, margin, pageHeight - 8);
  doc.text(`Página 1 de 1`, pageWidth - margin, pageHeight - 8, { align: "right" });

  // Download automático com nome limpo
  const cleanName = (term.recipientName || "Colaborador").replace(/\s+/g, "_");
  const filename = `Termo_${cleanName}_${authCodeStr.replace(/[^A-Za-z0-9_-]/g, "")}.pdf`;
  doc.save(filename);
}

// ==========================================
// 6. RELATÓRIO DE CONTRATOS DE TI
// ==========================================

export interface ExportContractsParams {
  contracts: Contract[];
  filtersSummary?: string;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
  totalMonthlyAmount?: number;
  totalYearlyAmount?: number;
}

export async function exportContractsReport(params: ExportContractsParams) {
  const {
    contracts,
    filtersSummary,
    currentUser,
    format: exportFormat,
    totalMonthlyAmount,
    totalYearlyAmount,
  } = params;

  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Contratos de TI";
  const now = new Date();

  const formatDateSafe = (dStr: string | null | undefined) => {
    if (!dStr) return "-";
    const clean = dStr.split("T")[0];
    const [y, m, d] = clean.split("-");
    if (y && m && d) return `${d}/${m}/${y}`;
    return dStr;
  };

  const getStatusLabel = (c: Contract) => {
    const s = c.effectiveStatus || c.status;
    if (s === "ACTIVE") return "Vigente";
    if (s === "EXPIRING") return "Vence em 30d";
    if (s === "EXPIRED") return "Expirado";
    if (s === "CANCELLED") return "Cancelado";
    return s;
  };

  if (exportFormat === "pdf") {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const startY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: contracts.length,
      },
      logos
    );

    const head = [
      [
        "Objeto / Contrato",
        "Fornecedor",
        "N° Contrato",
        "Categoria",
        "Período",
        "Valor Base",
        "Custo Mensal",
        "Custo Anual",
        "Vigência",
        "Situação",
      ],
    ];

    const body = contracts.map((c) => {
      const vigencia = `${formatDateSafe(c.startDate)} a ${c.endDate ? formatDateSafe(c.endDate) : "Indeterminado"}`;
      return [
        c.title,
        c.provider,
        c.contractNumber || "-",
        c.category || "Geral",
        c.billingCycle === "YEARLY" ? "Anual" : "Mensal",
        maskCurrency(c.amount),
        maskCurrency(c.monthlyAmount),
        maskCurrency(c.yearlyAmount),
        vigencia,
        getStatusLabel(c),
      ];
    });

    let monthlySum = totalMonthlyAmount;
    let yearlySum = totalYearlyAmount;
    if (monthlySum === undefined || yearlySum === undefined) {
      monthlySum = 0;
      yearlySum = 0;
      contracts.forEach((c) => {
        const s = c.effectiveStatus || c.status;
        if (s === "ACTIVE" || s === "EXPIRING") {
          monthlySum! += c.monthlyAmount;
          yearlySum! += c.yearlyAmount;
        }
      });
    }

    const foot = [
      [
        "TOTAIS VIGENTES:",
        "",
        "",
        "",
        "",
        "",
        maskCurrency(monthlySum),
        maskCurrency(yearlySum),
        "",
        "",
      ],
    ];

    autoTable(doc, {
      startY,
      head,
      body: body.length > 0 ? body : [["Nenhum contrato encontrado para os filtros selecionados.", "", "", "", "", "", "", "", "", ""]],
      foot: contracts.length > 0 ? foot : undefined,
      theme: "striped",
      styles: {
        overflow: "linebreak",
        cellPadding: 1.8,
        fontSize: 7.2,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 7.5,
        cellPadding: 2,
      },
      bodyStyles: {
        fontSize: 7.2,
        textColor: [51, 65, 85],
        cellPadding: 1.8,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        fontSize: 8.5,
        cellPadding: { top: 2.6, bottom: 2.6, left: 1.8, right: 1.8 },
      },
      columnStyles: {
        0: { cellWidth: 45 },
        1: { cellWidth: 34 },
        2: { halign: "center", cellWidth: 18 },
        3: { cellWidth: 28 },
        4: { halign: "center", cellWidth: 16 },
        5: { halign: "right", cellWidth: 23 },
        6: { halign: "right", fontStyle: "bold", cellWidth: 24 },
        7: { halign: "right", fontStyle: "bold", cellWidth: 25 },
        8: { halign: "center", cellWidth: 35 },
        9: { halign: "center", cellWidth: 21 },
      },
      didParseCell: (data) => {
        if (data.section === "head") {
          if (data.column.index === 5 || data.column.index === 6 || data.column.index === 7) {
            data.cell.styles.halign = "right";
          }
        }
        if (data.section === "foot") {
          data.cell.styles.fontSize = 8.5;
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.cellPadding = { top: 2.6, bottom: 2.6, left: 1.8, right: 1.8 };
          if (data.column.index === 6 || data.column.index === 7) {
            data.cell.styles.halign = "right";
            data.cell.styles.textColor = [30, 58, 138];
          }
          if (data.column.index === 0) {
            data.cell.styles.halign = "left";
            data.cell.styles.textColor = [15, 23, 42];
          }
        }
      },
      margin: { left: 14, right: 14 },
      tableWidth: 269,
    });

    setupPdfFooter(doc, systemName);
    doc.save(`Relatorio_Contratos_TI_${filenameDate}.pdf`);
    return;
  }

  // EXCEL (.xlsx)
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Contratos de TI", {
    views: [{ showGridLines: true }],
  });

  // Banner Corporativo
  sheet.mergeCells("A1:K1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:K2");
  const subCell = sheet.getCell("A2");
  subCell.value = `RELATÓRIO DE CONTRATOS DE TI (Emissão: ${format(now, "dd/MM/yyyy HH:mm")})`;
  subCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF334155" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 22;

  if (filtersSummary) {
    sheet.mergeCells("A3:K3");
    const filterCell = sheet.getCell("A3");
    filterCell.value = `Filtros Aplicados: ${filtersSummary} | Emitido por: ${currentUser?.name || "Operador"}`;
    filterCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF64748B" } };
    sheet.getRow(3).height = 18;
  }

  const startHeaderRow = filtersSummary ? 5 : 4;
  const headerRow = sheet.getRow(startHeaderRow);
  headerRow.values = [
    "Objeto / Título",
    "Fornecedor / Razão Social",
    "N° Contrato",
    "Categoria",
    "Periodicidade",
    "Valor Base (R$)",
    "Custo Mensal Real (R$)",
    "Custo Anual Real (R$)",
    "Início da Vigência",
    "Término da Vigência",
    "Situação",
  ];
  headerRow.height = 24;

  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  let currentRow = startHeaderRow + 1;
  const dataStartRow = currentRow;

  contracts.forEach((c) => {
    const row = sheet.getRow(currentRow);
    row.values = [
      c.title,
      c.provider,
      c.contractNumber || "-",
      c.category || "Geral",
      c.billingCycle === "YEARLY" ? "Anual" : "Mensal",
      c.amount,
      c.monthlyAmount,
      c.yearlyAmount,
      formatDateSafe(c.startDate),
      c.endDate ? formatDateSafe(c.endDate) : "Indeterminado",
      getStatusLabel(c),
    ];

    row.getCell(6).numFmt = '"R$" #,##0.00';
    row.getCell(7).numFmt = '"R$" #,##0.00';
    row.getCell(8).numFmt = '"R$" #,##0.00';

    row.getCell(5).alignment = { horizontal: "center" };
    row.getCell(9).alignment = { horizontal: "center" };
    row.getCell(10).alignment = { horizontal: "center" };
    row.getCell(11).alignment = { horizontal: "center" };

    row.eachCell((cell) => {
      cell.font = { name: "Arial", size: 9 };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });

    currentRow++;
  });

  if (contracts.length > 0) {
    const totalRow = sheet.getRow(currentRow);
    totalRow.getCell(1).value = "TOTAL VIGENTE:";
    totalRow.getCell(7).value = {
      formula: `SUM(G${dataStartRow}:G${currentRow - 1})`,
    };
    totalRow.getCell(8).value = {
      formula: `SUM(H${dataStartRow}:H${currentRow - 1})`,
    };

    totalRow.getCell(7).numFmt = '"R$" #,##0.00';
    totalRow.getCell(8).numFmt = '"R$" #,##0.00';

    totalRow.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      cell.border = {
        top: { style: "thin", color: { argb: "FF94A3B8" } },
        bottom: { style: "double", color: { argb: "FF0F172A" } },
      };
    });
  }

  sheet.columns = [
    { width: 34 },
    { width: 28 },
    { width: 16 },
    { width: 20 },
    { width: 14 },
    { width: 18 },
    { width: 20 },
    { width: 20 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Contratos_TI_${filenameDate}.xlsx`
  );
}

