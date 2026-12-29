import type jsPDF from "jspdf";

async function loadPdfLibs() {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { JsPDF, autoTable };
}

async function loadExcelJS() {
  const mod = await import("exceljs");
  return mod.default;
}
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { api } from "@/lib/api";
import { Contract } from "./contractService";
import {
  PrintingMonthlyBatchDetail,
  formatReferenceMonthLong,
  formatUnitPrice,
} from "./printingService";
import { maskCurrency } from "@/lib/masks";

// ============================================================================
// DESIGN SYSTEM DE PDF (TASTE-SKILL · ACCENT-LADDER EDITORIAL SWISS)
// ============================================================================
const PDF_THEME = {
  primary: [47, 43, 140] as [number, number, number],       // #2F2B8C (SCTI Brand Primary)
  primarySoft: [244, 244, 251] as [number, number, number],   // #F4F4FB (Tonal step)
  primaryBorder: [216, 214, 242] as [number, number, number], // #D8D6F2
  emerald: [4, 120, 87] as [number, number, number],          // #047857 (SCTI Secondary / Success)
  emeraldSoft: [236, 253, 245] as [number, number, number],   // #ECFDF5
  amber: [180, 83, 9] as [number, number, number],            // #B45309
  amberSoft: [254, 243, 199] as [number, number, number],     // #FEF3C7
  rose: [190, 18, 60] as [number, number, number],            // #BE123C
  roseSoft: [255, 241, 242] as [number, number, number],      // #FFF1F2
  ink: [15, 23, 42] as [number, number, number],              // #0F172A (Full ink)
  inkSecondary: [51, 65, 85] as [number, number, number],     // #334155
  inkMuted: [100, 116, 139] as [number, number, number],      // #64748B
  surface: [248, 250, 252] as [number, number, number],       // #F8FAFC
  surfaceAlt: [241, 245, 249] as [number, number, number],    // #F1F5F9
  hairline: [226, 232, 240] as [number, number, number],      // #E2E8F0
};

// Cache em memória para o nome do sistema configurado na aba 'Identidade'
let cachedSystemName: string | null = null;

export async function getSystemName(forceRefresh = false): Promise<string> {
  if (cachedSystemName && !forceRefresh) return cachedSystemName;
  try {
    const res = await api.get("/settings?keys=COMPANY_NAME");
    if (Array.isArray(res.data)) {
      const found = res.data.find((s: any) => s.key === "COMPANY_NAME");
      if (found && found.value && typeof found.value === "string" && found.value.trim()) {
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
  headerSignatureLabel?: string;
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

// Renderizador unificado das 3 logos institucionais com divisores sutis
function renderGroupLogos(
  doc: jsPDF,
  logos: GroupLogos,
  startX: number,
  startY: number,
  targetHeight = 9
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
      doc.setDrawColor(...PDF_THEME.hairline);
      doc.setLineWidth(0.3);
      doc.line(currentX, startY + 1.5, currentX, startY + targetHeight - 1.5);
      currentX += 3;
    }
  });

  return { endX: currentX, height: targetHeight };
}

function renderFallbackLogo(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(x, y, 40, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("GRUPO SERRANA", x + 20, y + 6.4, { align: "center" });
}

// Faixa superior Accent-Ladder (Primária #2F2B8C + Degrau Esmeralda #047857)
function renderTopAccentBar(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(0, 0, pageWidth, 2.5, "F");
  doc.setFillColor(...PDF_THEME.emerald);
  doc.rect(pageWidth - 48, 0, 48, 2.5, "F");
}

// Cabeçalho Editorial Swiss (Accent-Ladder)
function renderPdfHeader(
  doc: jsPDF,
  meta: ReportMetadata,
  logos: GroupLogos
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const startY = 9;

  renderTopAccentBar(doc);

  // Esquerda: Logos do Grupo Serrana
  renderGroupLogos(doc, logos, marginX, startY, 8.8);

  // Direita: Bloco de Metadados de Emissão alinhado ao grid
  const now = new Date();
  const dateStr = format(now, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const emitterStr = meta.currentUser?.name || "Operador SCTI";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text(`Emissão: ${dateStr}`, pageWidth - marginX, startY + 2.5, { align: "right" });
  doc.text(`Operador: ${emitterStr}`, pageWidth - marginX, startY + 6.2, { align: "right" });

  // Bloco Principal de Título com barra vertical Accent-Ladder
  const titleBlockY = startY + 12.5;
  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(marginX, titleBlockY, 1.4, 11, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.primary);
  doc.text(
    meta.subTitle || "GRUPO SERRANA  ·  DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO",
    marginX + 4,
    titleBlockY + 3.2
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...PDF_THEME.ink);
  doc.text(meta.title, marginX + 4, titleBlockY + 9.6);

  let currentY: number;

  if (meta.headerSignatureLabel) {
    // Campo limpo de assinatura alinhado à direita, sem contador de registros
    const sigWidth = 72;
    const sigEndX = pageWidth - marginX;
    const sigStartX = sigEndX - sigWidth;
    const sigLineY = titleBlockY + 15.5;

    doc.setDrawColor(...PDF_THEME.inkSecondary);
    doc.setLineWidth(0.35);
    doc.line(sigStartX, sigLineY, sigEndX, sigLineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_THEME.ink);
    doc.text(meta.headerSignatureLabel, sigStartX + sigWidth / 2, sigLineY + 4.2, {
      align: "center",
    });

    currentY = titleBlockY + 23.5;
  } else {
    // Contador de registros discreto à direita na linha do título
    const countText = `${meta.totalRecords} ${meta.totalRecords === 1 ? "registro" : "registros"}`;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    const countW = doc.getTextWidth(countText) + 6;
    doc.setFillColor(...PDF_THEME.primarySoft);
    doc.rect(pageWidth - marginX - countW, titleBlockY + 4, countW, 6.2, "F");
    doc.setFillColor(...PDF_THEME.primary);
    doc.rect(pageWidth - marginX - countW, titleBlockY + 4, 1, 6.2, "F");
    doc.setTextColor(...PDF_THEME.primary);
    doc.text(countText, pageWidth - marginX - countW / 2 + 0.5, titleBlockY + 8.1, {
      align: "center",
    });

    currentY = titleBlockY + 14;
  }

  // Faixa de Filtros Aplicados (Editorial Callout sem borda pesada)
  if (meta.filtersSummary) {
    doc.setFillColor(...PDF_THEME.surface);
    doc.rect(marginX, currentY, pageWidth - marginX * 2, 7, "F");
    doc.setFillColor(...PDF_THEME.inkMuted);
    doc.rect(marginX, currentY, 1, 7, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_THEME.inkSecondary);
    doc.text("Escopo / Filtros:", marginX + 3.5, currentY + 4.6);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...PDF_THEME.inkMuted);
    doc.text(meta.filtersSummary, marginX + 26, currentY + 4.6);

    currentY += 10;
  } else {
    doc.setDrawColor(...PDF_THEME.hairline);
    doc.setLineWidth(0.35);
    doc.line(marginX, currentY, pageWidth - marginX, currentY);
    currentY += 4.5;
  }

  return currentY;
}

// Strip de KPIs Executivos (Accent-Ladder Metric Cards)
interface PdfKpiItem {
  label: string;
  value: string | number;
  tone?: "primary" | "emerald" | "amber" | "rose" | "neutral";
}

function renderKpiStrip(doc: jsPDF, kpis: PdfKpiItem[], startY: number): number {
  if (!kpis || kpis.length === 0) return startY;
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const totalWidth = pageWidth - marginX * 2;
  const gap = 3.5;
  const cardWidth = (totalWidth - gap * (kpis.length - 1)) / kpis.length;
  const cardHeight = 13.5;

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (cardWidth + gap);
    const accentColor =
      kpi.tone === "emerald"
        ? PDF_THEME.emerald
        : kpi.tone === "amber"
        ? PDF_THEME.amber
        : kpi.tone === "rose"
        ? PDF_THEME.rose
        : kpi.tone === "neutral"
        ? PDF_THEME.inkMuted
        : PDF_THEME.primary;

    // Superfície tonal plana sem sombra
    doc.setFillColor(...PDF_THEME.surface);
    doc.rect(x, startY, cardWidth, cardHeight, "F");

    // Degrau lateral Accent-Ladder
    doc.setFillColor(...accentColor);
    doc.rect(x, startY, 1.2, cardHeight, "F");

    // Label superior
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...PDF_THEME.inkMuted);
    doc.text(kpi.label, x + 4, startY + 4.5);

    // Valor em destaque
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PDF_THEME.ink);
    doc.text(String(kpi.value), x + 4, startY + 10.6);
  });

  return startY + cardHeight + 4.5;
}

// Estilo unificado de tabelas no padrão Taste-Skill (sem grade vertical pesada, cabeçalho tonal com linha de acento)
function getEditorialTableConfig() {
  return {
    theme: "plain" as const,
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: { top: 2.6, bottom: 2.6, left: 2.5, right: 2.5 },
      textColor: PDF_THEME.inkSecondary,
      lineColor: PDF_THEME.hairline,
      lineWidth: 0,
    },
    headStyles: {
      fillColor: PDF_THEME.primarySoft,
      textColor: PDF_THEME.primary,
      fontStyle: "bold" as const,
      fontSize: 7.8,
      cellPadding: { top: 3, bottom: 3, left: 2.5, right: 2.5 },
    },
    alternateRowStyles: {
      fillColor: PDF_THEME.surface,
    },
    didDrawCell: (data: any) => {
      const doc = data.doc as jsPDF;
      if (data.section === "head") {
        // Linha sólida primária na base do cabeçalho
        doc.setDrawColor(...PDF_THEME.primary);
        doc.setLineWidth(0.5);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          data.cell.x + data.cell.width,
          data.cell.y + data.cell.height
        );
      } else if (data.section === "body") {
        // Linha horizontal sutil entre registros
        doc.setDrawColor(...PDF_THEME.hairline);
        doc.setLineWidth(0.2);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          data.cell.x + data.cell.width,
          data.cell.y + data.cell.height
        );
      }
    },
  };
}

// Rodapé Editorial com numeração tabular
function setupPdfFooter(doc: jsPDF, systemName = "SCTI - Serrana") {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    if (i > 1) {
      renderTopAccentBar(doc);
    }

    doc.setDrawColor(...PDF_THEME.hairline);
    doc.setLineWidth(0.35);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_THEME.primary);
    doc.text(systemName, marginX, pageHeight - 7);

    const sysW = doc.getTextWidth(systemName);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...PDF_THEME.inkMuted);
    doc.text("  ·  Grupo Serrana  ·  Documento de Uso Interno", marginX + sysW, pageHeight - 7);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_THEME.inkSecondary);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - marginX, pageHeight - 7, {
      align: "right",
    });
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
  preview?: boolean;
}

export async function exportInventoryReport(params: ExportInventoryParams) {
  const { items, allocations = [], includeCustody = false, filtersSummary, currentUser, format: exportFormat } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = includeCustody
    ? "Inventário Geral e Custódia de TI"
    : "Inventário Geral de Equipamentos de TI";
  const now = new Date();

  if (exportFormat === "pdf") {
    const { JsPDF, autoTable } = await loadPdfLibs();
    const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    let currentY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: items.length,
      },
      logos
    );

    const totalAvail = items.reduce((acc, i) => acc + (Number(i.qtyAvailable) || 0), 0);
    const totalInUse = items.reduce((acc, i) => acc + (Number(i.qtyInUse) || 0), 0);
    const totalDefective = items.reduce((acc, i) => acc + (Number(i.qtyDefective) || 0), 0);
    const grandTotal = totalAvail + totalInUse + totalDefective;

    currentY = renderKpiStrip(
      doc,
      [
        { label: "Estoque Total (Unid.)", value: grandTotal, tone: "primary" },
        { label: "Disponíveis em Estoque", value: totalAvail, tone: "emerald" },
        { label: "Alocados / Em Uso", value: totalInUse, tone: "primary" },
        { label: "Com Avaria / Manutenção", value: totalDefective, tone: totalDefective > 0 ? "rose" : "neutral" },
      ],
      currentY
    );

    const head = [["Item / Equipamento", "Categoria", "Disponível", "Com Avaria", "Em Uso", "Total"]];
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

    const tableCfg = getEditorialTableConfig();

    autoTable(doc, {
      ...tableCfg,
      startY: currentY,
      head,
      body: body.length > 0 ? body : [["Nenhum item de inventário encontrado.", "", "", "", "", ""]],
      columnStyles: {
        0: { cellWidth: "auto", fontStyle: "bold", textColor: PDF_THEME.ink },
        1: { cellWidth: 42 },
        2: { halign: "center", cellWidth: 22, textColor: PDF_THEME.emerald, fontStyle: "bold" },
        3: { halign: "center", cellWidth: 22 },
        4: { halign: "center", cellWidth: 20, textColor: PDF_THEME.primary },
        5: { halign: "center", fontStyle: "bold", cellWidth: 20, textColor: PDF_THEME.ink },
      },
      didParseCell: (data) => {
        if (data.section === "head" && data.column.index >= 2) {
          data.cell.styles.halign = "center";
        }
        if (data.section === "body" && data.column.index === 3) {
          const val = Number(data.cell.raw || 0);
          if (val > 0) {
            data.cell.styles.textColor = PDF_THEME.rose;
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
      margin: { left: 14, right: 14 },
    });

    if (includeCustody && allocations.length > 0) {
      let finalY = (doc as any).lastAutoTable.finalY + 9;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (finalY > pageHeight - 42) {
        doc.addPage();
        finalY = 16;
      }

      const isAllocationActive = (a: any) => {
        if (a.status === "RETURNED") return false;
        const pendingQty = Number(a.quantity) - Number(a.returnedQuantity || 0);
        return pendingQty > 0;
      };

      const targetItemIds = new Set(items.map((i) => i.id));
      const activeAllocations = allocations.filter((a) => {
        const itemMatches = a.itemId
          ? targetItemIds.has(a.itemId)
          : a.item?.id
          ? targetItemIds.has(a.item.id)
          : true;
        return isAllocationActive(a) && itemMatches;
      });

      // Cabeçalho de seção secundária com indicador Accent-Ladder
      doc.setFillColor(...PDF_THEME.primary);
      doc.rect(14, finalY, 1.4, 8.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...PDF_THEME.ink);
      doc.text("Detalhamento Nominal de Custódia (Itens em Uso)", 18, finalY + 4);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_THEME.inkMuted);
      doc.text(
        `${activeAllocations.length} ${activeAllocations.length === 1 ? "alocação ativa" : "alocações ativas"}`,
        18,
        finalY + 8
      );

      const custodyHead = [["Equipamento", "Responsável / Destinatário", "Filial", "Qtd", "Saída", "Registrado por"]];
      const custodyBody = activeAllocations.map((a) => [
        a.item?.name || "Item",
        a.recipient,
        a.branch?.name || "Não definida",
        String(a.quantity - (a.returnedQuantity || 0)),
        a.checkoutDate ? format(new Date(a.checkoutDate), "dd/MM/yyyy") : "-",
        a.user?.name || "Sistema",
      ]);

      autoTable(doc, {
        ...tableCfg,
        startY: finalY + 11,
        head: custodyHead,
        body:
          custodyBody.length > 0
            ? custodyBody
            : [["Nenhum item sob custódia no momento.", "", "", "", "", ""]],
        columnStyles: {
          0: { cellWidth: "auto", fontStyle: "bold", textColor: PDF_THEME.ink },
          1: { cellWidth: 46 },
          2: { cellWidth: 30 },
          3: { halign: "center", cellWidth: 14, fontStyle: "bold", textColor: PDF_THEME.primary },
          4: { halign: "center", cellWidth: 22 },
          5: { cellWidth: 28 },
        },
        didParseCell: (data) => {
          if (data.section === "head" && (data.column.index === 3 || data.column.index === 4)) {
            data.cell.styles.halign = "center";
          }
        },
        margin: { left: 14, right: 14 },
      });
    }

    setupPdfFooter(doc, systemName);
    const filename = `Relatorio_Inventario_${filenameDate}.pdf`;
    if (params.preview) {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      return { blob, blobUrl, filename };
    }
    doc.save(filename);
    return;
  }

  // GERAÇÃO EM EXCEL (.xlsx)
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  workbook.created = new Date();

  const sheet1 = workbook.addWorksheet("Estoque Geral", {
    views: [{ showGridLines: true }],
  });

  sheet1.mergeCells("A1:F1");
  const titleCell = sheet1.getCell("A1");
  titleCell.value = "GRUPO SERRANA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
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

  sheet1.columns = [
    { width: 36 },
    { width: 24 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  if (includeCustody && allocations.length > 0) {
    const sheet2 = workbook.addWorksheet("Custódia Detalhada", {
      views: [{ showGridLines: true }],
    });

    sheet2.mergeCells("A1:G1");
    const titleCell2 = sheet2.getCell("A1");
    titleCell2.value = "GRUPO SERRANA - DETALHAMENTO DE ITENS SOB CUSTÓDIA / USO";
    titleCell2.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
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
      if (a.status === "RETURNED") return false;
      const pendingQty = Number(a.quantity) - Number(a.returnedQuantity || 0);
      return pendingQty > 0;
    };

    const targetItemIds = new Set(items.map((i) => i.id));
    const activeAllocations = allocations.filter((a) => {
      const itemMatches = a.itemId
        ? targetItemIds.has(a.itemId)
        : a.item?.id
        ? targetItemIds.has(a.item.id)
        : true;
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
// 2. RELATÓRIO DE SAÍDAS & ALOCAÇÕES EM USO
// ==========================================

export interface ExportAllocationsParams {
  allocations: any[];
  filters?: any;
  filtersSummary?: string;
  metadata?: any;
  currentUser?: { name: string; email?: string } | null;
  format?: "pdf" | "excel";
  preview?: boolean;
}

export async function exportAllocationsReport(params: ExportAllocationsParams) {
  const { allocations, filtersSummary, currentUser, format: exportFormat = "pdf" } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Saídas e Custódia de Equipamentos";
  const now = new Date();

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      const str = String(dateStr).trim();
      if (/^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) {
        const [y, m, d] = str.substring(0, 10).split('-').map(Number);
        return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
      }
      return format(new Date(dateStr), "dd/MM/yyyy HH:mm", { locale: ptBR });
    } catch {
      return dateStr;
    }
  };

  if (exportFormat === "pdf") {
    const { JsPDF, autoTable } = await loadPdfLibs();
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    const currentY = renderPdfHeader(
      doc,
      {
        title,
        subTitle: "GRUPO SERRANA  ·  CONTROLE DE EQUIPAMENTOS EM USO E CUSTÓDIA",
        currentUser,
        filtersSummary,
        totalRecords: allocations.length,
      },
      logos
    );

    const head = [["Equipamento / Item", "Destinatário", "Filial", "Tipo", "Identificação / Acessos", "Data Saída", "Qtd", "Status"]];
    const body = allocations.map((alloc) => {
      const pendingQty = Math.max(0, (alloc.quantity || 0) - (alloc.returnedQuantity || 0));
      const statusLabel = alloc.status === "RETURNED" || pendingQty === 0
        ? "Devolvido"
        : alloc.returnedQuantity > 0
        ? "Parcial"
        : "Em Uso";

      let details = "-";
      if (alloc.allocationType === "CELULAR_TABLET") {
        const parts = [];
        if (alloc.rca) parts.push(`RCA: ${alloc.rca}`);
        if (alloc.phoneNumber) parts.push(`Tel: ${alloc.phoneNumber}`);
        if (alloc.deviceEmail) parts.push(`Email: ${alloc.deviceEmail}`);
        if (alloc.term?.serialOrImei) parts.push(`Serial/IMEI: ${alloc.term.serialOrImei}`);
        details = parts.length > 0 ? parts.join(" | ") : "Celular/Tablet";
      } else if (alloc.allocationType === "COLETOR") {
        const parts = [];
        if (alloc.remoteUser) parts.push(`Remoto: ${alloc.remoteUser}`);
        if (alloc.deviceEmail) parts.push(`Email: ${alloc.deviceEmail}`);
        if (alloc.term?.serialOrImei) parts.push(`Serial: ${alloc.term.serialOrImei}`);
        details = parts.length > 0 ? parts.join(" | ") : "Coletor";
      } else if (alloc.allocationType === "NOTEBOOK_DESKTOP") {
        const parts = [];
        if (alloc.term?.serialOrImei) parts.push(`Serial: ${alloc.term.serialOrImei}`);
        if (alloc.term?.authCode) parts.push(`Termo ${alloc.term.authCode}`);
        details = parts.length > 0 ? parts.join(" | ") : "Notebook/PC";
      } else if (alloc.term) {
        details = `Termo ${alloc.term.authCode || `TR-${alloc.term.termNumber}`}`;
      } else if (alloc.notes) {
        details = alloc.notes;
      }

      const qtyDisplay = alloc.status === "RETURNED" || pendingQty === 0
        ? `${alloc.quantity} un`
        : `${pendingQty} / ${alloc.quantity} un`;

      return [
        alloc.item?.name || "Item não identificado",
        alloc.recipient || "-",
        alloc.branch?.name || "Não informado",
        alloc.allocationType === "CELULAR_TABLET" ? "Celular/Tablet" : alloc.allocationType === "COLETOR" ? "Coletor" : alloc.allocationType === "NOTEBOOK_DESKTOP" ? "Notebook/PC" : "Outros",
        details,
        formatDateTime(alloc.checkoutDate),
        qtyDisplay,
        statusLabel,
      ];
    });

    const tableCfg = getEditorialTableConfig();

    autoTable(doc, {
      ...tableCfg,
      startY: currentY,
      head,
      body: body.length > 0 ? body : [["Nenhuma alocação encontrada para os filtros selecionados.", "", "", "", "", "", "", ""]],
      columnStyles: {
        0: { cellWidth: 44, fontStyle: "bold", textColor: PDF_THEME.ink },
        1: { cellWidth: 38 },
        2: { cellWidth: 26 },
        3: { cellWidth: 24, halign: "center" },
        4: { cellWidth: "auto" },
        5: { cellWidth: 28, halign: "center" },
        6: { cellWidth: 24, halign: "center", fontStyle: "bold" },
        7: { cellWidth: 22, halign: "center", fontStyle: "bold" },
      },
      didParseCell: (data) => {
        if (data.section === "head" && [3, 5, 6, 7].includes(data.column.index)) {
          data.cell.styles.halign = "center";
        }
        if (data.section === "body" && data.column.index === 7) {
          const val = String(data.cell.raw);
          if (val === "Devolvido") {
            data.cell.styles.textColor = PDF_THEME.emerald;
          } else if (val === "Parcial") {
            data.cell.styles.textColor = PDF_THEME.amber;
          } else {
            data.cell.styles.textColor = PDF_THEME.primary;
          }
        }
      },
      margin: { left: 14, right: 14 },
    });

    setupPdfFooter(doc, systemName);
    const filename = `Relatorio_Saidas_Alocacoes_${filenameDate}.pdf`;
    if (params.preview) {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      return { blob, blobUrl, filename };
    }
    doc.save(filename);
    return;
  }

  // EXCEL
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  const sheet = workbook.addWorksheet("Saídas e Em Uso", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:H1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - CONTROLE DE SAÍDAS E CUSTÓDIA DE EQUIPAMENTOS";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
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
    "Equipamento / Item",
    "Destinatário",
    "Filial",
    "Tipo de Alocação",
    "Identificação / Acessos",
    "Data da Saída",
    "Quantidade",
    "Situação",
  ];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(2).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(5).alignment = { vertical: "middle", horizontal: "left" };

  allocations.forEach((alloc) => {
    const pendingQty = Math.max(0, (alloc.quantity || 0) - (alloc.returnedQuantity || 0));
    const statusLabel = alloc.status === "RETURNED" || pendingQty === 0
      ? "Devolvido"
      : alloc.returnedQuantity > 0
      ? "Parcial"
      : "Em Uso";

    let details = "-";
    if (alloc.allocationType === "CELULAR_TABLET") {
      const parts = [];
      if (alloc.rca) parts.push(`RCA: ${alloc.rca}`);
      if (alloc.phoneNumber) parts.push(`Tel: ${alloc.phoneNumber}`);
      if (alloc.deviceEmail) parts.push(`Email: ${alloc.deviceEmail}`);
      if (alloc.term?.serialOrImei) parts.push(`Serial/IMEI: ${alloc.term.serialOrImei}`);
      details = parts.length > 0 ? parts.join(" | ") : "Celular/Tablet";
    } else if (alloc.allocationType === "COLETOR") {
      const parts = [];
      if (alloc.remoteUser) parts.push(`Remoto: ${alloc.remoteUser}`);
      if (alloc.deviceEmail) parts.push(`Email: ${alloc.deviceEmail}`);
      if (alloc.term?.serialOrImei) parts.push(`Serial: ${alloc.term.serialOrImei}`);
      details = parts.length > 0 ? parts.join(" | ") : "Coletor";
    } else if (alloc.allocationType === "NOTEBOOK_DESKTOP") {
      const parts = [];
      if (alloc.term?.serialOrImei) parts.push(`Serial: ${alloc.term.serialOrImei}`);
      if (alloc.term?.authCode) parts.push(`Termo ${alloc.term.authCode}`);
      details = parts.length > 0 ? parts.join(" | ") : "Notebook/PC";
    } else if (alloc.term) {
      details = `Termo ${alloc.term.authCode || `TR-${alloc.term.termNumber}`}`;
    } else if (alloc.notes) {
      details = alloc.notes;
    }

    const qtyDisplay = alloc.status === "RETURNED" || pendingQty === 0
      ? alloc.quantity
      : `${pendingQty} pendente (${alloc.quantity} total)`;

    const row = sheet.addRow([
      alloc.item?.name || "Item não identificado",
      alloc.recipient || "-",
      alloc.branch?.name || "Não informado",
      alloc.allocationType || "OUTROS",
      details,
      formatDateTime(alloc.checkoutDate),
      qtyDisplay,
      statusLabel,
    ]);
    row.height = 20;
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(6).alignment = { horizontal: "center" };
    row.getCell(7).alignment = { horizontal: "center" };
    row.getCell(8).alignment = { horizontal: "center" };
  });

  sheet.columns = [
    { width: 34 },
    { width: 30 },
    { width: 22 },
    { width: 22 },
    { width: 36 },
    { width: 22 },
    { width: 20 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Saidas_Alocacoes_${filenameDate}.xlsx`
  );
}

// ==========================================
// 3. RELATÓRIO DE TERMOS DE RESPONSABILIDADE
// ==========================================

export interface ExportTermsParams {
  terms: any[];
  filters?: any;
  filtersSummary?: string;
  metadata?: any;
  currentUser?: { name: string; email?: string } | null;
  format?: "pdf" | "excel";
  preview?: boolean;
}

export async function exportTermsReport(params: ExportTermsParams) {
  const { terms, filtersSummary, currentUser, format: exportFormat = "pdf" } = params;
  const filenameDate = format(new Date(), "yyyyMMdd_HHmm");
  const systemName = await getSystemName();
  const title = "Relatório de Termos de Responsabilidade e Posse";
  const now = new Date();

  const formatCpf = (cpf?: string) => {
    if (!cpf) return "-";
    const c = cpf.replace(/\D/g, "");
    if (c.length === 11) return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    return cpf;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return format(new Date(dateStr), "dd/MM/yyyy", { locale: ptBR });
    } catch {
      return dateStr;
    }
  };

  if (exportFormat === "pdf") {
    const { JsPDF, autoTable } = await loadPdfLibs();
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    let currentY = renderPdfHeader(
      doc,
      {
        title,
        subTitle: "GRUPO SERRANA  ·  GESTÃO DE TERMOS DE RESPONSABILIDADE E POSSE",
        currentUser,
        filtersSummary,
        totalRecords: terms.length,
      },
      logos
    );

    const activeTerms = terms.filter((t) => t.status === "ACTIVE");
    const returnedTerms = terms.filter((t) => t.status === "RETURNED");
    const signedTerms = terms.filter((t) => Boolean(t.signedFileUrl));

    currentY = renderKpiStrip(
      doc,
      [
        { label: "Total de Termos", value: terms.length, tone: "primary" },
        { label: "Em Posse (Ativos)", value: activeTerms.length, tone: "emerald" },
        { label: "Devolvidos / Baixados", value: returnedTerms.length, tone: "neutral" },
        { label: "Assinados Anexados", value: `${signedTerms.length} / ${terms.length}`, tone: signedTerms.length === terms.length ? "emerald" : "amber" },
      ],
      currentY
    );

    const head = [["Código TR", "Colaborador", "CPF", "Equipamento", "Serial / IMEI", "Filial", "Data Entrega", "Qtd", "Situação", "Assinatura"]];
    const body = terms.map((term) => [
      term.authCode || `TR-${term.termNumber}`,
      term.recipientName || "-",
      formatCpf(term.recipientCpf),
      term.deviceName || "-",
      term.serialOrImei || "-",
      term.branch?.name || term.allocation?.branch?.name || "Não informado",
      formatDate(term.deliveryDate),
      `${term.quantity || 1} un`,
      term.status === "ACTIVE" ? "Em Posse" : "Devolvido",
      term.signedFileUrl ? "Assinado" : "Pendente",
    ]);

    const tableCfg = getEditorialTableConfig();

    autoTable(doc, {
      ...tableCfg,
      startY: currentY,
      head,
      body: body.length > 0 ? body : [["Nenhum termo de responsabilidade encontrado para os filtros selecionados.", "", "", "", "", "", "", "", "", ""]],
      columnStyles: {
        0: { cellWidth: 32, fontStyle: "bold", textColor: PDF_THEME.primary },
        1: { cellWidth: 38 },
        2: { cellWidth: 28, halign: "center" },
        3: { cellWidth: 36, fontStyle: "bold", textColor: PDF_THEME.ink },
        4: { cellWidth: 30, halign: "center" },
        5: { cellWidth: 26 },
        6: { cellWidth: 22, halign: "center" },
        7: { cellWidth: 16, halign: "center" },
        8: { cellWidth: 22, halign: "center", fontStyle: "bold" },
        9: { cellWidth: 20, halign: "center", fontStyle: "bold" },
      },
      didParseCell: (data) => {
        if (data.section === "head" && [2, 4, 6, 7, 8, 9].includes(data.column.index)) {
          data.cell.styles.halign = "center";
        }
        if (data.section === "body" && data.column.index === 8) {
          data.cell.styles.textColor =
            data.cell.raw === "Em Posse" ? PDF_THEME.emerald : PDF_THEME.inkMuted;
        }
        if (data.section === "body" && data.column.index === 9) {
          data.cell.styles.textColor =
            data.cell.raw === "Assinado" ? PDF_THEME.emerald : PDF_THEME.amber;
        }
      },
      margin: { left: 14, right: 14 },
    });

    setupPdfFooter(doc, systemName);
    const filename = `Relatorio_Termos_Responsabilidade_${filenameDate}.pdf`;
    if (params.preview) {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      return { blob, blobUrl, filename };
    }
    doc.save(filename);
    return;
  }

  // EXCEL
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  const sheet = workbook.addWorksheet("Termos de Responsabilidade", { views: [{ showGridLines: true }] });

  sheet.mergeCells("A1:J1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - RELATÓRIO DE TERMOS DE RESPONSABILIDADE E POSSE";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:J2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Relatório Emitido em: ${format(now, "dd/MM/yyyy HH:mm")} | Filtros: ${filtersSummary || "Todos os registros"} | Emitido por: ${currentUser?.name || "Operador"}`;
  subCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF475569" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  const headerRow = sheet.getRow(4);
  headerRow.values = [
    "Código TR",
    "Colaborador",
    "CPF",
    "Cargo / Função",
    "Equipamento / Modelo",
    "Nº de Série / IMEI",
    "Filial",
    "Data de Entrega",
    "Situação",
    "Termo Assinado",
  ];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(2).alignment = { vertical: "middle", horizontal: "left" };
  headerRow.getCell(5).alignment = { vertical: "middle", horizontal: "left" };

  terms.forEach((term) => {
    const row = sheet.addRow([
      term.authCode || `TR-${term.termNumber}`,
      term.recipientName || "-",
      formatCpf(term.recipientCpf),
      term.recipientRole || "-",
      term.deviceName || "-",
      term.serialOrImei || "-",
      term.branch?.name || term.allocation?.branch?.name || "Não informado",
      formatDate(term.deliveryDate),
      term.status === "ACTIVE" ? "Em Posse" : "Devolvido",
      term.signedFileUrl ? "Sim (Anexado)" : "Pendente",
    ]);
    row.height = 20;
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(6).alignment = { horizontal: "center" };
    row.getCell(7).alignment = { horizontal: "center" };
    row.getCell(8).alignment = { horizontal: "center" };
    row.getCell(9).alignment = { horizontal: "center" };
    row.getCell(10).alignment = { horizontal: "center" };
  });

  sheet.columns = [
    { width: 28 },
    { width: 32 },
    { width: 18 },
    { width: 22 },
    { width: 32 },
    { width: 24 },
    { width: 22 },
    { width: 18 },
    { width: 16 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Relatorio_Termos_Responsabilidade_${filenameDate}.xlsx`
  );
}



// =========================================================================
// 5. GERAÇÃO DE TERMO DE RESPONSABILIDADE (DESIGN EDITORIAL ACCENT-LADDER)
// =========================================================================

export async function generateResponsibilityTermPdf(
  term: any,
  options?: { preview?: boolean }
): Promise<{ blob: Blob; blobUrl: string; filename: string } | void> {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const [logos, systemName] = await Promise.all([
    getGroupLogosBase64(),
    getSystemName(),
  ]);

  renderTopAccentBar(doc);

  const startY = 9;
  renderGroupLogos(doc, logos, margin, startY, 8.8);

  const parseTermDate = (d: any): Date => {
    if (!d) return new Date();
    if (d instanceof Date) return d;
    const str = String(d).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, day] = str.split("-").map(Number);
      return new Date(y, m - 1, day, 12, 0, 0);
    }
    if (/^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) {
      const [y, m, day] = str.substring(0, 10).split("-").map(Number);
      return new Date(y, m - 1, day, 12, 0, 0);
    }
    const parsed = new Date(str);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  };

  const isReturned = term.status === "RETURNED";
  let headerDate: Date;
  if (isReturned) {
    headerDate = term.returnDate
      ? parseTermDate(term.returnDate)
      : term.updatedAt
      ? new Date(term.updatedAt)
      : new Date();
  } else if (
    term.updatedAt &&
    term.createdAt &&
    Math.abs(new Date(term.updatedAt).getTime() - new Date(term.createdAt).getTime()) > 2000
  ) {
    headerDate = new Date(term.updatedAt);
  } else if (term.createdAt) {
    headerDate = new Date(term.createdAt);
  } else {
    headerDate = term.deliveryDate ? parseTermDate(term.deliveryDate) : new Date();
  }
  const dateStr = format(headerDate, "dd/MM/yyyy HH:mm", { locale: ptBR });
  const authCodeStr = term.authCode || `SCTI-TR-${term.termNumber || "0001"}`;

  // Badge de código de autenticação à direita
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  const codeW = doc.getTextWidth(authCodeStr) + 6;
  doc.setFillColor(...PDF_THEME.primarySoft);
  doc.rect(pageWidth - margin - codeW, startY, codeW, 5.5, "F");
  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(pageWidth - margin - codeW, startY, 1, 5.5, "F");
  doc.setTextColor(...PDF_THEME.primary);
  doc.text(authCodeStr, pageWidth - margin - codeW / 2 + 0.5, startY + 3.8, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text(`Emissão: ${dateStr}`, pageWidth - margin, startY + 8.8, { align: "right" });

  // Bloco de Título com barra vertical Accent-Ladder
  const titleY = startY + 12.5;
  doc.setFillColor(...(isReturned ? PDF_THEME.emerald : PDF_THEME.primary));
  doc.rect(margin, titleY, 1.4, 10.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.primary);
  doc.text(
    "GRUPO SERRANA  ·  DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO",
    margin + 4,
    titleY + 3.2
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...PDF_THEME.ink);
  const docTitle = isReturned
    ? "Termo de Responsabilidade e Devolução de Equipamento"
    : "Termo de Responsabilidade e Entrega de Equipamento";
  doc.text(docTitle, margin + 4, titleY + 9);

  let currentY = titleY + 13;
  doc.setDrawColor(...PDF_THEME.hairline);
  doc.setLineWidth(0.35);
  doc.line(margin, currentY, pageWidth - margin, currentY);
  currentY += 4;

  const formatCpf = (cpf?: string) => {
    if (!cpf) return "-";
    const c = cpf.replace(/\D/g, "");
    if (c.length === 11) return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    return cpf;
  };

  const formatCurrency = (val?: number | null) => {
    if (val === null || val === undefined || isNaN(Number(val))) return "Não informado";
    return Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  // Cabeçalho de seção Accent-Ladder (barra lateral sólida + faixa tonal)
  const renderSectionHeader = (title: string, y: number) => {
    doc.setFillColor(...PDF_THEME.primarySoft);
    doc.rect(margin, y, contentWidth, 6, "F");
    doc.setFillColor(...PDF_THEME.primary);
    doc.rect(margin, y, 1.2, 6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_THEME.primary);
    doc.text(title, margin + 3.5, y + 4.1);
    return y + 7.5;
  };

  // Seção 1: Colaborador
  currentY = renderSectionHeader("Identificação do Colaborador (Recebedor)", currentY);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: PDF_THEME.ink },
    columnStyles: {
      0: { fontStyle: "bold", textColor: PDF_THEME.inkMuted, cellWidth: 32 },
      1: { cellWidth: 64, fontStyle: "bold" },
      2: { fontStyle: "bold", textColor: PDF_THEME.inkMuted, cellWidth: 30 },
      3: { cellWidth: 56 },
    },
    body: [
      ["Colaborador", term.recipientName || term.allocation?.recipient || "-", "CPF", formatCpf(term.recipientCpf)],
      ["Cargo / Função", term.recipientRole || "Não informado", "Filial", term.branch?.name || term.allocation?.branch?.name || "Não informado"],
      ["E-mail", term.recipientEmail || "-", "Telefone", term.recipientPhone || term.allocation?.phoneNumber || "-"],
    ],
    didDrawCell: (data) => {
      if (data.section === "body") {
        doc.setDrawColor(...PDF_THEME.hairline);
        doc.setLineWidth(0.15);
        doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
      }
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3.5;

  // Seção 2: Especificação do Equipamento
  currentY = renderSectionHeader("Especificação Técnica do Equipamento", currentY);

  const rawValue = term.deviceValue !== undefined && term.deviceValue !== null ? term.deviceValue : null;
  const formattedValue = formatCurrency(rawValue);

  const totalQty = term.quantity || term.allocation?.quantity || 1;
  const returnedQty = term.allocation?.returnedQuantity || (isReturned ? totalQty : 0);
  const pendingQty = Math.max(0, totalQty - returnedQty);
  const quantityFormatted = `${pendingQty}/${totalQty} un`;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: PDF_THEME.ink },
    columnStyles: {
      0: { fontStyle: "bold", textColor: PDF_THEME.inkMuted, cellWidth: 32 },
      1: { cellWidth: 64, fontStyle: "bold" },
      2: { fontStyle: "bold", textColor: PDF_THEME.inkMuted, cellWidth: 30 },
      3: { cellWidth: 56 },
    },
    body: [
      ["Categoria", term.category || (term.allocation?.allocationType === 'CELULAR_TABLET' ? 'CELULAR' : term.allocation?.allocationType === 'COLETOR' ? 'COLETOR' : term.allocation?.allocationType === 'NOTEBOOK_DESKTOP' ? 'NOTEBOOK' : 'Equipamento'), "Dispositivo", term.deviceName || term.allocation?.item?.name || "-"],
      ["Quantidade", quantityFormatted, "Nº Série / IMEI", term.serialOrImei || "-"],
      ["Valor Estimado", formattedValue, "Linha / Chip", term.chipNumber || term.allocation?.phoneNumber || "Nenhum"],
      [
        "Condição Entrega",
        term.deliveryCondition || "Bom estado",
        "Situação da Posse",
        isReturned ? term.returnCondition || "Devolvido" : "Em posse ativa",
      ],
      ...((term.deviceEmail || term.allocation?.deviceEmail) ? [["E-mail Aparelho", term.deviceEmail || term.allocation?.deviceEmail, "", ""]] : []),
    ],
    didDrawCell: (data) => {
      if (data.section === "body") {
        doc.setDrawColor(...PDF_THEME.hairline);
        doc.setLineWidth(0.15);
        doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
      }
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3.5;

  // Seção 3: Acessórios Inclusos e Prazos
  currentY = renderSectionHeader("Acessórios Inclusos, Prazos e Observações", currentY);

  const accessoriesList =
    Array.isArray(term.accessories) && term.accessories.length > 0
      ? term.accessories.join("   ·   ")
      : "Nenhum acessório adicional registrado";

  const deliveryDateObj = term.deliveryDate
    ? parseTermDate(term.deliveryDate)
    : term.createdAt
    ? new Date(term.createdAt)
    : new Date();
  const deliveryDateStr = format(deliveryDateObj, "dd/MM/yyyy", { locale: ptBR });

  let returnFieldStr: string;
  if (isReturned) {
    const returnDateObj = term.returnDate
      ? new Date(term.returnDate)
      : term.updatedAt
      ? new Date(term.updatedAt)
      : new Date();
    const returnDateStr = format(returnDateObj, "dd/MM/yyyy HH:mm", { locale: ptBR });
    returnFieldStr = `Devolução: ${returnDateStr} (${term.returnCondition || "Bom estado"})`;
  } else {
    const expectedStr = term.expectedReturnDate
      ? format(parseTermDate(term.expectedReturnDate), "dd/MM/yyyy", { locale: ptBR })
      : "Uso contínuo / Indeterminado";
    returnFieldStr = `Previsão: ${expectedStr}`;
  }

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: PDF_THEME.ink },
    columnStyles: {
      0: { fontStyle: "bold", textColor: PDF_THEME.inkMuted, cellWidth: 32 },
      1: { cellWidth: contentWidth - 32 },
    },
    body: [
      ["Acessórios", accessoriesList],
      ["Datas e Prazos", `Entrega: ${deliveryDateStr}    ·    ${returnFieldStr}`],
      ["Observações", term.notes || term.allocation?.notes || "Sem observações adicionais."],
    ],
    didDrawCell: (data) => {
      if (data.section === "body") {
        doc.setDrawColor(...PDF_THEME.hairline);
        doc.setLineWidth(0.15);
        doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
      }
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  // Seção 4: Cláusulas e Compromissos Legais
  currentY = renderSectionHeader("Cláusulas e Compromissos de Responsabilidade", currentY);
  currentY += 3.5;

  const clausulas = [
    "1. Detenção e Uso Exclusivo: O colaborador reconhece que detém apenas a guarda provisória do equipamento, destinado estritamente à execução de suas atividades profissionais corporativas, sendo terminantemente vedado emprestar, alugar ou ceder o bem a terceiros.",
    "2. Guarda, Conservação e Sinistros: O colaborador compromete-se a zelar pela integridade física do bem. Em caso de extravio, furto, roubo ou dano, obriga-se a comunicar formalmente o Departamento de TI de imediato e apresentar boletim de ocorrência quando aplicável.",
    "3. Devolução: Ao término das atividades, alteração de função ou rescisão contratual, o equipamento e todos os seus acessórios deverão ser devolvidos imediatamente à TI em perfeito estado, ressalvado o desgaste natural decorrente do uso regular.",
    "4. Uso de Linha e Recursos: As linhas móveis e conexões corporativas devem ser empregadas exclusivamente para fins de serviço. O tráfego de dados e ligações poderá ser auditado pela empresa.",
    "5. Inspeção e Ressarcimento: O equipamento está sujeito a vistorias e inventários periódicos pela TI. Constatado dano decorrente de dolo ou culpa grave/negligência, o colaborador responderá pelos custos de reparo ou reposição nos termos da legislação vigente.",
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.3);
  doc.setTextColor(...PDF_THEME.inkSecondary);

  clausulas.forEach((clause) => {
    const lines = doc.splitTextToSize(clause, contentWidth);
    doc.text(lines, margin, currentY);
    currentY += lines.length * 3.3 + 1.2;
  });

  currentY += 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...PDF_THEME.ink);
  doc.text(
    "Declaro estar plenamente ciente e de acordo com todas as disposições e compromissos deste termo.",
    margin,
    currentY
  );
  currentY += 5.5;

  // Seção 5: Assinaturas no padrão Accent-Ladder
  const boxWidth = (contentWidth - 6) / 2;
  const boxHeight = 28;

  // Box 1 (Esquerda): Assinatura do Colaborador
  doc.setFillColor(...PDF_THEME.surface);
  doc.rect(margin, currentY, boxWidth, boxHeight, "F");
  doc.setFillColor(...PDF_THEME.inkSecondary);
  doc.rect(margin, currentY, 1.2, boxHeight, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text("ASSINATURA DO COLABORADOR (RECEBEDOR)", margin + boxWidth / 2, currentY + 5, {
    align: "center",
  });

  doc.setDrawColor(...PDF_THEME.inkMuted);
  doc.setLineWidth(0.3);
  doc.line(margin + 8, currentY + 18, margin + boxWidth - 8, currentY + 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...PDF_THEME.ink);
  doc.text((term.recipientName || "Colaborador").toUpperCase(), margin + boxWidth / 2, currentY + 22, {
    align: "center",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text(`CPF: ${formatCpf(term.recipientCpf)}`, margin + boxWidth / 2, currentY + 25.5, {
    align: "center",
  });

  // Box 2 (Direita): Chancela Eletrônica da TI
  const box2X = margin + boxWidth + 6;
  doc.setFillColor(...PDF_THEME.primarySoft);
  doc.rect(box2X, currentY, boxWidth, boxHeight, "F");
  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(box2X, currentY, 1.2, boxHeight, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...PDF_THEME.primary);
  doc.text("CHANCELA DE AUTENTICAÇÃO DIGITAL · TI", box2X + 4, currentY + 5);

  const techName = term.technician?.name || "Equipe de TI";
  const techEmail = term.technician?.email ? `(${term.technician.email})` : "";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(...PDF_THEME.inkSecondary);
  doc.text(`Responsável TI: ${techName} ${techEmail}`, box2X + 4, currentY + 10.2);
  doc.text(`Registro temporal: ${dateStr}`, box2X + 4, currentY + 14.2);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PDF_THEME.primary);
  doc.text(`Código: ${authCodeStr}`, box2X + 4, currentY + 18.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text(
    `Emitido eletronicamente via ${systemName}.${isReturned ? " [DEVOLVIDO]" : ""}`,
    box2X + 4,
    currentY + 22.8
  );
  doc.text("Possui fé pública interna e dispensa assinatura física do emissor.", box2X + 4, currentY + 25.8);

  setupPdfFooter(doc, systemName);

  const cleanName = (term.recipientName || "Colaborador").replace(/\s+/g, "_");
  const filename = `Termo_${cleanName}_${authCodeStr.replace(/[^A-Za-z0-9_-]/g, "")}.pdf`;

  if (options?.preview) {
    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);
    return { blob, blobUrl, filename };
  }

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
  preview?: boolean;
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
  const title = "Gestão de Contratos e Fornecedores de TI";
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

  if (exportFormat === "pdf") {
    const { JsPDF, autoTable } = await loadPdfLibs();
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();
    let currentY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: contracts.length,
      },
      logos
    );

    const activeCount = contracts.filter((c) => (c.effectiveStatus || c.status) === "ACTIVE").length;
    const expiringCount = contracts.filter((c) => (c.effectiveStatus || c.status) === "EXPIRING").length;

    currentY = renderKpiStrip(
      doc,
      [
        { label: "Contratos Listados", value: contracts.length, tone: "primary" },
        { label: "Vigentes / A Vencer (30d)", value: `${activeCount} / ${expiringCount}`, tone: expiringCount > 0 ? "amber" : "emerald" },
        { label: "Custo Mensal Vigente", value: maskCurrency(monthlySum), tone: "primary" },
        { label: "Custo Anual Projetado", value: maskCurrency(yearlySum), tone: "emerald" },
      ],
      currentY
    );

    const head = [
      [
        "Objeto / Contrato",
        "Fornecedor",
        "N° Contrato",
        "Categoria",
        "Ciclo",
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

    const foot = [
      [
        "TOTAIS VIGENTES",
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

    const tableCfg = getEditorialTableConfig();

    autoTable(doc, {
      ...tableCfg,
      startY: currentY,
      head,
      body: body.length > 0 ? body : [["Nenhum contrato encontrado para os filtros selecionados.", "", "", "", "", "", "", "", "", ""]],
      foot: contracts.length > 0 ? foot : undefined,
      styles: {
        ...tableCfg.styles,
        overflow: "linebreak",
        cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 },
        fontSize: 7.4,
      },
      headStyles: {
        ...tableCfg.headStyles,
        fontSize: 7.5,
        cellPadding: { top: 2.6, bottom: 2.6, left: 2, right: 2 },
      },
      footStyles: {
        fillColor: PDF_THEME.primarySoft,
        textColor: PDF_THEME.ink,
        fontStyle: "bold",
        fontSize: 8.2,
        cellPadding: { top: 2.8, bottom: 2.8, left: 2, right: 2 },
      },
      columnStyles: {
        0: { cellWidth: 45, fontStyle: "bold", textColor: PDF_THEME.ink },
        1: { cellWidth: 34 },
        2: { halign: "center", cellWidth: 18 },
        3: { cellWidth: 28 },
        4: { halign: "center", cellWidth: 16 },
        5: { halign: "right", cellWidth: 23 },
        6: { halign: "right", fontStyle: "bold", cellWidth: 24, textColor: PDF_THEME.ink },
        7: { halign: "right", fontStyle: "bold", cellWidth: 25, textColor: PDF_THEME.primary },
        8: { halign: "center", cellWidth: 35 },
        9: { halign: "center", cellWidth: 21, fontStyle: "bold" },
      },
      didParseCell: (data) => {
        if (data.section === "head") {
          if ([5, 6, 7].includes(data.column.index)) {
            data.cell.styles.halign = "right";
          } else if ([2, 4, 8, 9].includes(data.column.index)) {
            data.cell.styles.halign = "center";
          }
        }
        if (data.section === "body" && data.column.index === 9) {
          const val = String(data.cell.raw || "");
          if (val === "Vigente") data.cell.styles.textColor = PDF_THEME.emerald;
          else if (val === "Vence em 30d") data.cell.styles.textColor = PDF_THEME.amber;
          else if (val === "Expirado" || val === "Cancelado") data.cell.styles.textColor = PDF_THEME.rose;
        }
        if (data.section === "foot") {
          if (data.column.index === 6 || data.column.index === 7) {
            data.cell.styles.halign = "right";
            data.cell.styles.textColor = PDF_THEME.primary;
          }
          if (data.column.index === 0) {
            data.cell.styles.halign = "left";
            data.cell.styles.textColor = PDF_THEME.ink;
          }
        }
      },
      margin: { left: 14, right: 14 },
      tableWidth: 269,
    });

    setupPdfFooter(doc, systemName);
    const filename = `Relatorio_Contratos_TI_${filenameDate}.pdf`;
    if (params.preview) {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      return { blob, blobUrl, filename };
    }
    doc.save(filename);
    return;
  }

  // EXCEL (.xlsx)
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Contratos de TI", {
    views: [{ showGridLines: true }],
  });

  sheet.mergeCells("A1:K1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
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

// ============================================================================
// 7. EXPORTAÇÃO DE ARTIGO DA BASE DE CONHECIMENTO (EDITORIAL ACCENT-LADDER)
// ============================================================================

interface InlineToken {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  mark?: boolean;
  link?: string;
}

function parseMarkdownInline(text: string, baseStyle: Omit<InlineToken, "text"> = {}): InlineToken[] {
  if (!text) return [];
  const tokens: InlineToken[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~~[^~]+~~|==[^=]+==|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: text.slice(lastIndex, match.index), ...baseStyle });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push({ text: token.slice(2, -2), ...baseStyle, bold: true });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push({ text: token.slice(1, -1), ...baseStyle, italic: true });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push({ text: token.slice(1, -1), ...baseStyle, code: true });
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      tokens.push({ text: token.slice(2, -2), ...baseStyle, strike: true });
    } else if (token.startsWith("==") && token.endsWith("==")) {
      tokens.push({ text: token.slice(2, -2), ...baseStyle, mark: true });
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        tokens.push({ text: m[1], ...baseStyle, link: m[2], underline: true });
      } else {
        tokens.push({ text: token, ...baseStyle });
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.slice(lastIndex), ...baseStyle });
  }

  return tokens;
}

function extractInlineTokensFromNode(
  node: Node,
  inherited: Omit<InlineToken, "text"> = {}
): InlineToken[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = node.textContent || "";
    return parseMarkdownInline(raw, inherited);
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    return [{ text: "\n", ...inherited }];
  }

  const nextStyle: Omit<InlineToken, "text"> = { ...inherited };
  if (tag === "strong" || tag === "b") nextStyle.bold = true;
  if (tag === "em" || tag === "i") nextStyle.italic = true;
  if (tag === "u") nextStyle.underline = true;
  if (tag === "s" || tag === "strike" || tag === "del") nextStyle.strike = true;
  if (tag === "code") nextStyle.code = true;
  if (tag === "mark") nextStyle.mark = true;
  if (tag === "a") {
    nextStyle.link = el.getAttribute("href") || undefined;
    nextStyle.underline = true;
  }

  const result: InlineToken[] = [];
  el.childNodes.forEach((child) => {
    result.push(...extractInlineTokensFromNode(child, nextStyle));
  });
  return result;
}

async function loadExternalImageAsDataUrl(
  src: string
): Promise<{ data: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const w = img.naturalWidth || img.width || 400;
        const h = img.naturalHeight || img.height || 300;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0);
          resolve({ data: canvas.toDataURL("image/png"), width: w, height: h });
          return;
        }
      } catch (e) {
        console.warn("Falha ao converter imagem do artigo para PDF:", e);
      }
      resolve(null);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function convertMarkdownToHtmlIfNeeded(content: string): string {
  if (!content) return "";
  if (/<[a-z][\s\S]*>/i.test(content)) return content;

  const lines = content.split("\n");
  const htmlLines: string[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, "");
    if (line.trim().startsWith("```")) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        inCodeBlock = false;
        htmlLines.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(
        line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      );
      continue;
    }

    if (line.startsWith("### ")) {
      htmlLines.push(`<h3>${line.slice(4)}</h3>`);
    } else if (line.startsWith("## ")) {
      htmlLines.push(`<h2>${line.slice(3)}</h2>`);
    } else if (line.startsWith("# ")) {
      htmlLines.push(`<h1>${line.slice(2)}</h1>`);
    } else if (/^---+$/.test(line.trim())) {
      htmlLines.push("<hr />");
    } else if (line.startsWith("> ")) {
      htmlLines.push(`<blockquote><p>${line.slice(2)}</p></blockquote>`);
    } else if (/^- \[(x|X| )\]\s+(.*)/.test(line)) {
      const m = line.match(/^- \[(x|X| )\]\s+(.*)/)!;
      const checked = m[1].toLowerCase() === "x";
      htmlLines.push(
        `<ul data-type="taskList"><li data-type="taskItem" data-checked="${checked}"><div><p>${m[2]}</p></div></li></ul>`
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      htmlLines.push(`<ul><li><p>${line.slice(2)}</p></li></ul>`);
    } else if (/^\d+\.\s+(.*)/.test(line)) {
      const m = line.match(/^\d+\.\s+(.*)/)!;
      htmlLines.push(`<ol><li><p>${m[1]}</p></li></ol>`);
    } else if (line.startsWith("`") && line.endsWith("`") && line.length > 2) {
      htmlLines.push(`<pre><code>${line.slice(1, -1)}</code></pre>`);
    } else if (!line.trim()) {
      htmlLines.push("<p></p>");
    } else {
      htmlLines.push(`<p>${line}</p>`);
    }
  }

  if (inCodeBlock && codeLines.length > 0) {
    htmlLines.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
  }

  return htmlLines.join("\n");
}

export async function exportKnowledgeArticlePdf(article: {
  title: string;
  content: string;
  category?: { name: string } | null;
  author?: { name: string } | null;
  createdAt?: string;
  updatedAt?: string;
  tags?: string[];
  attachments?: { fileName: string }[];
}) {
  const { JsPDF, autoTable } = await loadPdfLibs();
  const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logos = await getGroupLogosBase64();
  const systemName = await getSystemName();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const maxWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  // 1. Cabeçalho Editorial Accent-Ladder
  renderTopAccentBar(doc);
  renderGroupLogos(doc, logos, marginX, 9, 8.8);

  const nowStr = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const createdStr = article.createdAt
    ? format(new Date(article.createdAt), "dd/MM/yyyy", { locale: ptBR })
    : nowStr;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.inkMuted);
  doc.text(`Exportado em: ${nowStr}`, pageWidth - marginX, 11.5, { align: "right" });
  doc.text(`Autor: ${article.author?.name || "Equipe TI"}`, pageWidth - marginX, 15, {
    align: "right",
  });
  doc.text(`Publicação: ${createdStr}`, pageWidth - marginX, 18.5, { align: "right" });

  let currentY = 23;

  // Bloco Editorial do Título com barra vertical Accent-Ladder
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  const titleLines = doc.splitTextToSize(article.title, maxWidth - 5);
  const titleBlockH = titleLines.length * 6.2 + 5.5;

  doc.setFillColor(...PDF_THEME.primary);
  doc.rect(marginX, currentY, 1.4, titleBlockH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_THEME.primary);
  const categoryLabel = (article.category?.name || "PROCEDIMENTO TÉCNICO").toUpperCase();
  doc.text(`BASE DE CONHECIMENTO TI  ·  ${categoryLabel}`, marginX + 4, currentY + 3.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...PDF_THEME.ink);
  doc.text(titleLines, marginX + 4, currentY + 9.2);
  currentY += titleBlockH + 2.5;

  // Tags em pílulas tonais se existirem
  if (article.tags && article.tags.length > 0) {
    let tagX = marginX;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    for (const tag of article.tags) {
      const label = `#${tag}`;
      const w = doc.getTextWidth(label) + 4;
      if (tagX + w > pageWidth - marginX) {
        tagX = marginX;
        currentY += 5.5;
      }
      doc.setFillColor(...PDF_THEME.primarySoft);
      doc.rect(tagX, currentY - 3.2, w, 4.5, "F");
      doc.setTextColor(...PDF_THEME.primary);
      doc.text(label, tagX + 2, currentY - 0.1);
      tagX += w + 2;
    }
    currentY += 4.5;
  }

  // Linha divisória sutil
  doc.setDrawColor(...PDF_THEME.hairline);
  doc.setLineWidth(0.35);
  doc.line(marginX, currentY, pageWidth - marginX, currentY);
  currentY += 6.5;

  const ensureSpace = (neededHeight: number) => {
    if (currentY + neededHeight > bottomLimit) {
      doc.addPage();
      renderTopAccentBar(doc);
      currentY = 15;
    }
  };

  const renderRichParagraph = (
    tokens: InlineToken[],
    options: {
      x?: number;
      width?: number;
      fontSize?: number;
      lineHeight?: number;
      defaultColor?: [number, number, number];
      defaultItalic?: boolean;
      defaultBold?: boolean;
      align?: string;
    } = {}
  ) => {
    const startX = options.x ?? marginX;
    const availWidth = options.width ?? pageWidth - startX - marginX;
    const fontSize = options.fontSize ?? 10;
    const lineHeight = options.lineHeight ?? 5;
    const defaultColor = options.defaultColor ?? PDF_THEME.inkSecondary;

    interface WordPiece {
      word: string;
      style: Omit<InlineToken, "text">;
      isNewline?: boolean;
    }
    const pieces: WordPiece[] = [];

    for (const tk of tokens) {
      const style: Omit<InlineToken, "text"> = {
        bold: tk.bold || options.defaultBold,
        italic: tk.italic || options.defaultItalic,
        underline: tk.underline,
        strike: tk.strike,
        code: tk.code,
        mark: tk.mark,
        link: tk.link,
      };
      const subLines = tk.text.split("\n");
      subLines.forEach((sub, idx) => {
        if (idx > 0) {
          pieces.push({ word: "", style, isNewline: true });
        }
        const words = sub.split(/(\s+)/);
        for (const w of words) {
          if (w.length > 0) {
            pieces.push({ word: w, style });
          }
        }
      });
    }

    if (pieces.length === 0) {
      currentY += lineHeight * 0.5;
      return;
    }

    const applyPieceFont = (style: Omit<InlineToken, "text">) => {
      if (style.code) {
        doc.setFont("courier", style.bold ? "bold" : "normal");
        doc.setFontSize(fontSize * 0.9);
      } else {
        const fontStyle =
          style.bold && style.italic
            ? "bolditalic"
            : style.bold
            ? "bold"
            : style.italic
            ? "italic"
            : "normal";
        doc.setFont("helvetica", fontStyle);
        doc.setFontSize(fontSize);
      }
    };

    let lines: WordPiece[][] = [[]];
    let currentLineWidth = 0;

    for (const piece of pieces) {
      if (piece.isNewline) {
        lines.push([]);
        currentLineWidth = 0;
        continue;
      }

      applyPieceFont(piece.style);
      const pieceWidth = doc.getTextWidth(piece.word) + (piece.style.code ? 1.2 : 0);

      if (lines[lines.length - 1].length === 0 && /^\s+$/.test(piece.word)) {
        continue;
      }

      if (currentLineWidth + pieceWidth > availWidth && lines[lines.length - 1].length > 0) {
        lines.push([]);
        currentLineWidth = 0;
        if (/^\s+$/.test(piece.word)) {
          continue;
        }
      }

      lines[lines.length - 1].push(piece);
      currentLineWidth += pieceWidth;
    }

    for (const linePieces of lines) {
      ensureSpace(lineHeight + 1);

      let cursorX = startX;
      if (options.align === "center" || options.align === "right") {
        let totalW = 0;
        for (const p of linePieces) {
          applyPieceFont(p.style);
          totalW += doc.getTextWidth(p.word) + (p.style.code ? 1.2 : 0);
        }
        if (options.align === "center") {
          cursorX = startX + Math.max(0, (availWidth - totalW) / 2);
        } else if (options.align === "right") {
          cursorX = startX + Math.max(0, availWidth - totalW);
        }
      }

      for (const p of linePieces) {
        applyPieceFont(p.style);
        const w = doc.getTextWidth(p.word);

        if (p.style.mark && p.word.trim().length > 0) {
          doc.setFillColor(254, 240, 138);
          doc.rect(cursorX - 0.3, currentY - fontSize * 0.3, w + 0.6, fontSize * 0.4, "F");
        } else if (p.style.code && p.word.trim().length > 0) {
          doc.setFillColor(...PDF_THEME.primarySoft);
          doc.rect(cursorX - 0.2, currentY - fontSize * 0.3, w + 1.4, fontSize * 0.4, "F");
          cursorX += 0.5;
        }

        if (p.style.link || p.style.code) {
          doc.setTextColor(...PDF_THEME.primary);
        } else if (p.style.mark) {
          doc.setTextColor(...PDF_THEME.ink);
        } else {
          doc.setTextColor(defaultColor[0], defaultColor[1], defaultColor[2]);
        }

        doc.text(p.word, cursorX, currentY);

        if (p.style.underline) {
          doc.setDrawColor(
            p.style.link ? PDF_THEME.primary[0] : defaultColor[0],
            p.style.link ? PDF_THEME.primary[1] : defaultColor[1],
            p.style.link ? PDF_THEME.primary[2] : defaultColor[2]
          );
          doc.setLineWidth(0.25);
          doc.line(cursorX, currentY + 0.6, cursorX + w, currentY + 0.6);
        }

        if (p.style.strike) {
          doc.setDrawColor(defaultColor[0], defaultColor[1], defaultColor[2]);
          doc.setLineWidth(0.25);
          doc.line(cursorX, currentY - fontSize * 0.1, cursorX + w, currentY - fontSize * 0.1);
        }

        cursorX += w + (p.style.code ? 0.7 : 0);
      }

      currentY += lineHeight;
    }
  };

  const normalizedHtml = convertMarkdownToHtmlIfNeeded(article.content || "");
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(normalizedHtml, "text/html");

  const renderElementNode = async (el: HTMLElement, indentLevel = 0) => {
    const tag = el.tagName.toLowerCase();
    const indentX = marginX + indentLevel * 6;
    const blockWidth = pageWidth - indentX - marginX;
    const textAlign = el.style?.textAlign || undefined;

    if (tag === "h1") {
      ensureSpace(12);
      currentY += 3;
      doc.setFillColor(...PDF_THEME.primary);
      doc.rect(indentX, currentY - 3.8, 1.2, 5.2, "F");
      const tokens = extractInlineTokensFromNode(el, { bold: true });
      renderRichParagraph(tokens, {
        x: indentX + 3,
        width: blockWidth - 3,
        fontSize: 13.5,
        lineHeight: 6,
        defaultColor: PDF_THEME.ink,
        defaultBold: true,
        align: textAlign,
      });
      doc.setDrawColor(...PDF_THEME.hairline);
      doc.setLineWidth(0.35);
      doc.line(indentX, currentY - 3, pageWidth - marginX, currentY - 3);
      currentY += 2;
      return;
    }

    if (tag === "h2") {
      ensureSpace(10);
      currentY += 2.5;
      const tokens = extractInlineTokensFromNode(el, { bold: true });
      renderRichParagraph(tokens, {
        x: indentX,
        width: blockWidth,
        fontSize: 12,
        lineHeight: 5.5,
        defaultColor: PDF_THEME.ink,
        defaultBold: true,
        align: textAlign,
      });
      currentY += 1;
      return;
    }

    if (tag === "h3" || tag === "h4") {
      ensureSpace(8);
      currentY += 2;
      const tokens = extractInlineTokensFromNode(el, { bold: true });
      renderRichParagraph(tokens, {
        x: indentX,
        width: blockWidth,
        fontSize: 10.6,
        lineHeight: 5,
        defaultColor: PDF_THEME.primary,
        defaultBold: true,
        align: textAlign,
      });
      currentY += 0.8;
      return;
    }

    if (tag === "p") {
      const imgs = el.querySelectorAll("img");
      if (imgs.length > 0 && !(el.textContent || "").trim()) {
        for (const imgEl of Array.from(imgs)) {
          await renderElementNode(imgEl as HTMLElement, indentLevel);
        }
        return;
      }

      const tokens = extractInlineTokensFromNode(el);
      if (tokens.length === 0 || tokens.every((t) => !t.text.trim())) {
        currentY += 2.5;
        return;
      }

      renderRichParagraph(tokens, {
        x: indentX,
        width: blockWidth,
        fontSize: 9.8,
        lineHeight: 4.8,
        defaultColor: PDF_THEME.inkSecondary,
        align: textAlign,
      });
      currentY += 1.5;

      for (const imgEl of Array.from(imgs)) {
        await renderElementNode(imgEl as HTMLElement, indentLevel);
      }
      return;
    }

    if (tag === "blockquote") {
      const tokens = extractInlineTokensFromNode(el, { italic: true });
      if (tokens.length === 0) return;

      ensureSpace(10);
      const quoteStartY = currentY - 3.2;
      renderRichParagraph(tokens, {
        x: indentX + 4,
        width: blockWidth - 6,
        fontSize: 9.5,
        lineHeight: 4.6,
        defaultColor: PDF_THEME.inkSecondary,
        defaultItalic: true,
      });
      const quoteEndY = currentY - 2;
      doc.setFillColor(...PDF_THEME.primary);
      doc.rect(indentX, quoteStartY, 1.2, Math.max(4, quoteEndY - quoteStartY), "F");
      currentY += 2;
      return;
    }

    if (tag === "pre" || (tag === "div" && el.classList.contains("knowledge-code-block-wrapper"))) {
      const codeEl = el.querySelector("code") || el;
      const rawCode = (codeEl.textContent || "").replace(/\r\n/g, "\n").trimEnd();
      if (!rawCode) return;

      doc.setFont("courier", "normal");
      doc.setFontSize(8.5);
      const wrappedCodeLines: string[] = [];
      for (const codeLine of rawCode.split("\n")) {
        const split = doc.splitTextToSize(codeLine || " ", blockWidth - 7);
        wrappedCodeLines.push(...split);
      }

      const lineH = 4.2;
      let idx = 0;
      while (idx < wrappedCodeLines.length) {
        ensureSpace(10);
        const availLines = Math.max(1, Math.floor((bottomLimit - currentY - 4) / lineH));
        const chunk = wrappedCodeLines.slice(idx, idx + availLines);
        const boxH = chunk.length * lineH + 5;

        // Bloco de código com superfície tonal e barra lateral Accent-Ladder
        doc.setFillColor(...PDF_THEME.surface);
        doc.rect(indentX, currentY - 3, blockWidth, boxH, "F");
        doc.setFillColor(...PDF_THEME.primary);
        doc.rect(indentX, currentY - 3, 1.2, boxH, "F");

        doc.setFont("courier", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...PDF_THEME.ink);
        let codeY = currentY + 1;
        for (const cl of chunk) {
          doc.text(cl, indentX + 4, codeY);
          codeY += lineH;
        }

        currentY += boxH + 2.5;
        idx += chunk.length;
      }
      return;
    }

    if (tag === "ul" || tag === "ol") {
      const isTaskList = el.getAttribute("data-type") === "taskList";
      const isOrdered = tag === "ol";
      let itemIndex = 1;

      for (const child of Array.from(el.children)) {
        const childEl = child as HTMLElement;
        if (childEl.tagName.toLowerCase() !== "li") continue;

        ensureSpace(6);
        const isTaskItem =
          isTaskList || childEl.getAttribute("data-type") === "taskItem";
        const isChecked =
          childEl.getAttribute("data-checked") === "true" ||
          Boolean(childEl.querySelector('input[type="checkbox"]:checked'));

        const cloneLi = childEl.cloneNode(true) as HTMLElement;
        cloneLi.querySelectorAll("ul, ol, label").forEach((sub) => sub.remove());
        const liTokens = extractInlineTokensFromNode(cloneLi);

        const bulletX = indentX + 1.5;
        const textStartX = indentX + 6.5;
        const textWidth = pageWidth - textStartX - marginX;

        if (isTaskItem) {
          if (isChecked) {
            doc.setFillColor(...PDF_THEME.emerald);
            doc.rect(bulletX, currentY - 3, 3.2, 3.2, "F");
            doc.setDrawColor(255, 255, 255);
            doc.setLineWidth(0.4);
            doc.line(bulletX + 0.7, currentY - 1.3, bulletX + 1.4, currentY - 0.6);
            doc.line(bulletX + 1.4, currentY - 0.6, bulletX + 2.5, currentY - 2.2);
          } else {
            doc.setDrawColor(...PDF_THEME.inkMuted);
            doc.setLineWidth(0.35);
            doc.rect(bulletX, currentY - 3, 3.2, 3.2, "S");
          }
        } else if (isOrdered) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9.5);
          doc.setTextColor(...PDF_THEME.primary);
          doc.text(`${itemIndex}.`, bulletX, currentY);
        } else {
          doc.setFillColor(...PDF_THEME.primary);
          doc.rect(bulletX + 0.5, currentY - 2, 1.5, 1.5, "F");
        }

        renderRichParagraph(liTokens, {
          x: textStartX,
          width: textWidth,
          fontSize: 9.8,
          lineHeight: 4.8,
          defaultColor: isTaskItem && isChecked ? PDF_THEME.inkMuted : PDF_THEME.inkSecondary,
        });

        const nestedLists = childEl.querySelectorAll(":scope > ul, :scope > ol, :scope > div > ul, :scope > div > ol");
        for (const nested of Array.from(nestedLists)) {
          await renderElementNode(nested as HTMLElement, indentLevel + 1);
        }

        itemIndex++;
      }
      currentY += 1.5;
      return;
    }

    if (tag === "table") {
      const headRows: string[][] = [];
      const bodyRows: string[][] = [];

      const trs = Array.from(el.querySelectorAll("tr"));
      trs.forEach((tr, rowIdx) => {
        const cells = Array.from(tr.querySelectorAll("th, td")).map((c) =>
          (c.textContent || "").trim()
        );
        const hasTh = tr.querySelectorAll("th").length > 0;
        if (hasTh || (rowIdx === 0 && headRows.length === 0 && trs.length > 1)) {
          headRows.push(cells);
        } else {
          bodyRows.push(cells);
        }
      });

      if (headRows.length > 0 || bodyRows.length > 0) {
        ensureSpace(14);
        const tableCfg = getEditorialTableConfig();
        autoTable(doc, {
          ...tableCfg,
          startY: currentY - 2,
          head: headRows.length > 0 ? headRows : undefined,
          body: bodyRows,
          margin: { left: indentX, right: marginX },
        });
        currentY = (doc as any).lastAutoTable.finalY + 5;
      }
      return;
    }

    if (tag === "hr") {
      ensureSpace(6);
      doc.setDrawColor(...PDF_THEME.hairline);
      doc.setLineWidth(0.35);
      doc.line(indentX, currentY - 1, pageWidth - marginX, currentY - 1);
      currentY += 4;
      return;
    }

    if (tag === "img") {
      const src = el.getAttribute("src");
      if (!src) return;
      const loaded = await loadExternalImageAsDataUrl(src);
      if (loaded) {
        const ratio = loaded.width / loaded.height;
        let targetW = Math.min(blockWidth, loaded.width * 0.2645);
        if (targetW < 40) targetW = Math.min(blockWidth, 120);
        let targetH = targetW / ratio;
        if (targetH > 110) {
          targetH = 110;
          targetW = targetH * ratio;
        }
        ensureSpace(targetH + 6);
        try {
          doc.addImage(loaded.data, "PNG", indentX, currentY - 2, targetW, targetH);
          currentY += targetH + 4;
        } catch (err) {
          console.warn("Erro ao embutir imagem no PDF:", err);
        }
      }
      return;
    }

    if (el.children.length > 0) {
      for (const child of Array.from(el.children)) {
        await renderElementNode(child as HTMLElement, indentLevel);
      }
    } else {
      const tokens = extractInlineTokensFromNode(el);
      if (tokens.length > 0) {
        renderRichParagraph(tokens, {
          x: indentX,
          width: blockWidth,
          fontSize: 9.8,
          lineHeight: 4.8,
          defaultColor: PDF_THEME.inkSecondary,
        });
      }
    }
  };

  for (const node of Array.from(parsedDoc.body.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      await renderElementNode(node as HTMLElement, 0);
    } else if (node.nodeType === Node.TEXT_NODE && (node.textContent || "").trim()) {
      const tokens = parseMarkdownInline((node.textContent || "").trim());
      renderRichParagraph(tokens, { fontSize: 9.8, lineHeight: 4.8 });
      currentY += 1.5;
    }
  }

  if (article.attachments && article.attachments.length > 0) {
    ensureSpace(16);
    currentY += 3;
    const boxH = article.attachments.length * 4.5 + 8;
    doc.setFillColor(...PDF_THEME.surface);
    doc.rect(marginX, currentY, maxWidth, boxH, "F");
    doc.setFillColor(...PDF_THEME.primary);
    doc.rect(marginX, currentY, 1.2, boxH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...PDF_THEME.primary);
    doc.text(`Arquivos Anexados (${article.attachments.length})`, marginX + 4, currentY + 4.8);
    currentY += 8.8;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_THEME.inkSecondary);
    for (const att of article.attachments) {
      ensureSpace(5);
      doc.text(`·  ${att.fileName}`, marginX + 4, currentY);
      currentY += 4.2;
    }
  }

  setupPdfFooter(doc, systemName);

  const safeTitle = article.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

  doc.save(`Artigo_${safeTitle || "Base_Conhecimento"}.pdf`);
}

// ============================================================================
// RELATÓRIO DE CUSTOS DE IMPRESSÃO E COMANDAS (PDF & EXCEL)
// ============================================================================

export interface ExportPrintingBatchParams {
  batch: PrintingMonthlyBatchDetail;
  currentUser?: { name: string; email?: string } | null;
  format: "pdf" | "excel";
  preview?: boolean;
  includeSectorSummary?: boolean;
}

export async function exportPrintingBatchReport(params: ExportPrintingBatchParams) {
  const { batch, currentUser, format: exportFormat, includeSectorSummary = true } = params;

  const systemName = await getSystemName();
  const monthLabel = formatReferenceMonthLong(batch.referenceMonth);
  const title = `Custos de Impressão e Comandas — ${monthLabel}`;
  const unitPriceLabel = formatUnitPrice(batch.pageUnitPrice);
  const now = new Date();
  const filenameBase = `Custos_Impressao_${batch.referenceMonth}`;

  const filtersParts = [`Valor/página: ${unitPriceLabel}`];
  if (batch.notes?.trim()) {
    filtersParts.push(`Obs./NF: ${batch.notes.trim()}`);
  }
  const filtersSummary = filtersParts.join("  |  ");

  if (exportFormat === "pdf") {
    const { JsPDF, autoTable } = await loadPdfLibs();
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const logos = await getGroupLogosBase64();

    let currentY = renderPdfHeader(
      doc,
      {
        title,
        currentUser,
        filtersSummary,
        totalRecords: batch.entries.length,
        headerSignatureLabel: "Supervisor de TI",
      },
      logos
    );

    currentY = renderKpiStrip(
      doc,
      [
        {
          label: "Total de Páginas",
          value: batch.totalPages.toLocaleString("pt-BR"),
          tone: "primary",
        },
        {
          label: "Subtotal Impressões",
          value: maskCurrency(batch.consumptionTotal),
          tone: "neutral",
        },
        {
          label: "Subtotal Comandas",
          value: maskCurrency(batch.comandaTotal),
          tone: "amber",
        },
        {
          label: "Total do Mês",
          value: maskCurrency(batch.grandTotal),
          tone: "emerald",
        },
      ],
      currentY
    );

    const tableCfg = getEditorialTableConfig();

    const head = [
      [
        "Tipo",
        "Impressora / Comanda",
        "Setor",
        "Nº Série",
        "Tipo de Consumo",
        "Leit. Anterior",
        "Leit. Atual",
        "Consumo",
        "Valor",
      ],
    ];

    const body = batch.entries.map((entry) => [
      entry.type === "CONSUMPTION" ? "Consumo" : "Comanda",
      entry.label,
      entry.sector,
      entry.type === "CONSUMPTION" ? entry.serialNumber || "—" : "—",
      entry.type === "COMANDA" ? entry.consumptionType || "—" : "—",
      entry.type === "CONSUMPTION" && entry.previousReading !== null && entry.previousReading !== undefined
        ? entry.previousReading.toLocaleString("pt-BR")
        : "—",
      entry.type === "CONSUMPTION" && entry.currentReading !== null && entry.currentReading !== undefined
        ? entry.currentReading.toLocaleString("pt-BR")
        : "—",
      entry.type === "CONSUMPTION" && entry.consumption !== null && entry.consumption !== undefined
        ? entry.consumption.toLocaleString("pt-BR")
        : "—",
      maskCurrency(entry.amount),
    ]);

    const foot = [
      [
        {
          content: "TOTAL DO MÊS",
          colSpan: 7,
          styles: { halign: "left" as const, textColor: PDF_THEME.ink },
        },
        {
          content: batch.totalPages.toLocaleString("pt-BR"),
          styles: { halign: "right" as const, textColor: PDF_THEME.primary },
        },
        {
          content: maskCurrency(batch.grandTotal),
          styles: { halign: "right" as const, textColor: PDF_THEME.primary },
        },
      ],
    ];

    autoTable(doc, {
      ...tableCfg,
      startY: currentY,
      head,
      body:
        body.length > 0
          ? body
          : [["Nenhum registro encontrado.", "", "", "", "", "", "", "", ""]],
      foot: batch.entries.length > 0 ? foot : undefined,
      styles: {
        ...tableCfg.styles,
        overflow: "linebreak",
        cellPadding: { top: 2.2, bottom: 2.2, left: 2.2, right: 2.2 },
        fontSize: 7.6,
      },
      headStyles: {
        ...tableCfg.headStyles,
        fontSize: 7.6,
        cellPadding: { top: 2.6, bottom: 2.6, left: 2.2, right: 2.2 },
      },
      footStyles: {
        fillColor: PDF_THEME.primarySoft,
        textColor: PDF_THEME.ink,
        fontStyle: "bold",
        fontSize: 8.2,
        cellPadding: { top: 2.3, bottom: 2.3, left: 2.2, right: 2.2 },
      },
      columnStyles: {
        0: { cellWidth: 21, fontStyle: "bold" },
        1: { cellWidth: 52, textColor: PDF_THEME.ink },
        2: { cellWidth: 32 },
        3: { cellWidth: 30, halign: "center" },
        4: { cellWidth: 34 },
        5: { cellWidth: 24, halign: "right" },
        6: { cellWidth: 24, halign: "right" },
        7: { cellWidth: 24, halign: "right" },
        8: { cellWidth: 28, halign: "right", fontStyle: "bold", textColor: PDF_THEME.ink },
      },
      didParseCell: (data) => {
        if (data.section === "head") {
          if ([5, 6, 7, 8].includes(data.column.index)) data.cell.styles.halign = "right";
          else if (data.column.index === 3) data.cell.styles.halign = "center";
        }
        if (data.section === "body" && data.column.index === 0) {
          data.cell.styles.textColor =
            data.cell.raw === "Consumo" ? PDF_THEME.primary : PDF_THEME.amber;
        }
        if (data.section === "foot") {
          if ([7, 8].includes(data.column.index)) {
            data.cell.styles.halign = "right";
            data.cell.styles.textColor = PDF_THEME.primary;
          }
          if (data.column.index === 0) {
            data.cell.styles.halign = "left";
          }
        }
      },
      margin: { left: 14, right: 14 },
      tableWidth: 269,
    });

    // Tabela de Rateio por Setor
    if (includeSectorSummary && batch.sectorSummary && batch.sectorSummary.length > 0) {
      let sectorY = (doc as any).lastAutoTable.finalY + 8;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (sectorY > pageHeight - 45) {
        doc.addPage();
        sectorY = 20;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...PDF_THEME.ink);
      doc.text("Rateio de Custos por Setor", 14, sectorY);
      sectorY += 3;

      const sectorHead = [["Setor", "Páginas", "Impressões", "Comandas", "Total", "Participação"]];
      const sectorBody = batch.sectorSummary.map((s) => [
        s.sector,
        s.pages.toLocaleString("pt-BR"),
        maskCurrency(s.consumptionTotal),
        maskCurrency(s.comandaTotal),
        maskCurrency(s.total),
        `${s.sharePct.toFixed(1).replace(".", ",")}%`,
      ]);
      const sectorFoot = [
        [
          "TOTAL",
          batch.totalPages.toLocaleString("pt-BR"),
          maskCurrency(batch.consumptionTotal),
          maskCurrency(batch.comandaTotal),
          maskCurrency(batch.grandTotal),
          "100,0%",
        ],
      ];

      autoTable(doc, {
        ...tableCfg,
        startY: sectorY,
        head: sectorHead,
        body: sectorBody,
        foot: sectorFoot,
        styles: {
          ...tableCfg.styles,
          fontSize: 7.8,
          cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
        },
        headStyles: {
          ...tableCfg.headStyles,
          fontSize: 7.6,
        },
        footStyles: {
          fillColor: PDF_THEME.primarySoft,
          textColor: PDF_THEME.ink,
          fontStyle: "bold",
          fontSize: 8,
        },
        columnStyles: {
          0: { cellWidth: 85, fontStyle: "bold", textColor: PDF_THEME.ink },
          1: { cellWidth: 32, halign: "right" },
          2: { cellWidth: 38, halign: "right" },
          3: { cellWidth: 38, halign: "right" },
          4: { cellWidth: 42, halign: "right", fontStyle: "bold", textColor: PDF_THEME.primary },
          5: { cellWidth: 34, halign: "right" },
        },
        didParseCell: (data) => {
          if ((data.section === "head" || data.section === "foot") && data.column.index >= 1) {
            data.cell.styles.halign = "right";
          }
          if (data.section === "foot" && data.column.index === 4) {
            data.cell.styles.textColor = PDF_THEME.primary;
          }
        },
        margin: { left: 14, right: 14 },
        tableWidth: 269,
      });
    }

    setupPdfFooter(doc, systemName);
    const filename = `${filenameBase}.pdf`;
    if (params.preview) {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      return { blob, blobUrl, filename };
    }
    doc.save(filename);
    return;
  }

  // EXCEL (.xlsx)
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = currentUser?.name || systemName;
  workbook.created = now;

  // Aba 1: Lançamento Mensal
  const sheet = workbook.addWorksheet("Lançamento Mensal", {
    views: [{ showGridLines: true }],
  });

  sheet.mergeCells("A1:I1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GRUPO SERRANA - DEPARTAMENTO DE TECNOLOGIA DA INFORMAÇÃO";
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:I2");
  const subCell = sheet.getCell("A2");
  subCell.value = `CUSTOS DE IMPRESSÃO E COMANDAS — ${monthLabel.toUpperCase()} (Emissão: ${format(now, "dd/MM/yyyy HH:mm")})`;
  subCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF334155" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 22;

  sheet.mergeCells("A3:I3");
  const metaCell = sheet.getCell("A3");
  metaCell.value = `${filtersSummary}  |  Emitido por: ${currentUser?.name || "Operador"}`;
  metaCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF64748B" } };
  sheet.getRow(3).height = 18;

  const headerRow = sheet.getRow(5);
  headerRow.values = [
    "Tipo",
    "Impressora / Comanda",
    "Setor",
    "Nº Série",
    "Tipo de Consumo",
    "Leitura Anterior",
    "Leitura Atual",
    "Consumo (págs.)",
    "Valor (R$)",
  ];
  headerRow.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF2F2B8C" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4FB" } };
  headerRow.height = 22;
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  for (let col = 6; col <= 9; col++) {
    headerRow.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
  }
  headerRow.eachCell((cell) => {
    cell.border = {
      bottom: { style: "medium", color: { argb: "FF2F2B8C" } },
      top: { style: "thin", color: { argb: "FFD8D6F2" } },
    };
  });

  let rowIdx = 6;
  for (const entry of batch.entries) {
    const row = sheet.getRow(rowIdx);
    row.values = [
      entry.type === "CONSUMPTION" ? "Consumo" : "Comanda",
      entry.label,
      entry.sector,
      entry.type === "CONSUMPTION" ? entry.serialNumber || "—" : "—",
      entry.type === "COMANDA" ? entry.consumptionType || "—" : "—",
      entry.type === "CONSUMPTION" && entry.previousReading !== null && entry.previousReading !== undefined
        ? entry.previousReading
        : "—",
      entry.type === "CONSUMPTION" && entry.currentReading !== null && entry.currentReading !== undefined
        ? entry.currentReading
        : "—",
      entry.type === "CONSUMPTION" && entry.consumption !== null && entry.consumption !== undefined
        ? entry.consumption
        : "—",
      entry.amount,
    ];
    row.font = { name: "Arial", size: 9.5, color: { argb: "FF1E293B" } };
    if (entry.type === "CONSUMPTION") {
      row.getCell(6).numFmt = "#,##0";
      row.getCell(7).numFmt = "#,##0";
      row.getCell(8).numFmt = "#,##0";
    }
    row.getCell(9).numFmt = '"R$ "#,##0.00';
    for (let col = 6; col <= 9; col++) {
      row.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
    }
    row.eachCell((cell) => {
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
    rowIdx++;
  }

  const totalRow = sheet.getRow(rowIdx);
  totalRow.values = [
    "TOTAL DO MÊS",
    "",
    "",
    "",
    "",
    "",
    "",
    batch.totalPages,
    batch.grandTotal,
  ];
  totalRow.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
  totalRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4FB" } };
  totalRow.height = 24;
  totalRow.getCell(8).numFmt = "#,##0";
  totalRow.getCell(8).alignment = { vertical: "middle", horizontal: "right" };
  totalRow.getCell(9).numFmt = '"R$ "#,##0.00';
  totalRow.getCell(9).alignment = { vertical: "middle", horizontal: "right" };
  totalRow.getCell(9).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF2F2B8C" } };

  sheet.columns = [
    { width: 14 },
    { width: 32 },
    { width: 22 },
    { width: 22 },
    { width: 24 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];

  // Aba 2: Rateio por Setor
  const sectorSheet = workbook.addWorksheet("Rateio por Setor", {
    views: [{ showGridLines: true }],
  });

  sectorSheet.mergeCells("A1:F1");
  const stTitle = sectorSheet.getCell("A1");
  stTitle.value = `RATEIO DE CUSTOS POR SETOR — ${monthLabel.toUpperCase()}`;
  stTitle.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  stTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2B8C" } };
  stTitle.alignment = { vertical: "middle", horizontal: "center" };
  sectorSheet.getRow(1).height = 26;

  const sHeader = sectorSheet.getRow(3);
  sHeader.values = ["Setor", "Páginas", "Impressões (R$)", "Comandas (R$)", "Total (R$)", "Participação"];
  sHeader.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF2F2B8C" } };
  sHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4FB" } };
  sHeader.height = 22;
  for (let col = 2; col <= 6; col++) {
    sHeader.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
  }

  let sIdx = 4;
  for (const s of batch.sectorSummary || []) {
    const r = sectorSheet.getRow(sIdx);
    r.values = [s.sector, s.pages, s.consumptionTotal, s.comandaTotal, s.total, s.sharePct / 100];
    r.font = { name: "Arial", size: 9.5, color: { argb: "FF1E293B" } };
    r.getCell(2).numFmt = "#,##0";
    r.getCell(3).numFmt = '"R$ "#,##0.00';
    r.getCell(4).numFmt = '"R$ "#,##0.00';
    r.getCell(5).numFmt = '"R$ "#,##0.00';
    r.getCell(6).numFmt = "0.0%";
    for (let col = 2; col <= 6; col++) {
      r.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
    }
    r.eachCell((cell) => {
      cell.border = { bottom: { style: "thin", color: { argb: "FFE2E8F0" } } };
    });
    sIdx++;
  }

  const sTotal = sectorSheet.getRow(sIdx);
  sTotal.values = [
    "TOTAL",
    batch.totalPages,
    batch.consumptionTotal,
    batch.comandaTotal,
    batch.grandTotal,
    1,
  ];
  sTotal.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
  sTotal.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4FB" } };
  sTotal.height = 24;
  sTotal.getCell(2).numFmt = "#,##0";
  sTotal.getCell(3).numFmt = '"R$ "#,##0.00';
  sTotal.getCell(4).numFmt = '"R$ "#,##0.00';
  sTotal.getCell(5).numFmt = '"R$ "#,##0.00';
  sTotal.getCell(6).numFmt = "0.0%";
  for (let col = 2; col <= 6; col++) {
    sTotal.getCell(col).alignment = { vertical: "middle", horizontal: "right" };
  }

  sectorSheet.columns = [
    { width: 30 },
    { width: 14 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 14 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, `${filenameBase}.xlsx`);
}
