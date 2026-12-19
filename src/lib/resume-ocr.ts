"use client";

import type { ResumeExtractionMethod } from "@/types/yuva";

export interface OcrProgressUpdate {
  stage: "reading_pdf" | "ocr_page" | "ocr_image" | "done";
  progress: number; // 0 to 100
  message: string;
}

export interface OcrExtractionResult {
  text: string;
  method: ResumeExtractionMethod;
  pageCount: number;
}

const MIN_EMBEDDED_TEXT_CHARS = 50;
const MAX_OCR_PDF_PAGES = 5;

/**
 * Extracts text from a PDF using PDF.js.
 * If the PDF appears scanned (little or no selectable text), renders up to 5 pages
 * to offscreen canvas and runs real OCR via Tesseract.js.
 */
async function extractFromPdf(
  file: File,
  onProgress?: (update: OcrProgressUpdate) => void
): Promise<OcrExtractionResult> {
  onProgress?.({ stage: "reading_pdf", progress: 10, message: "Loading PDF document..." });

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const pageCount = pdf.numPages;
  const pageTexts: string[] = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .filter(Boolean);

    // Reconstruct approximate lines using hasEOL flags where available
    let pageText = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      pageText += item.str;
      pageText += item.hasEOL ? "\n" : " ";
    }
    const cleaned = pageText.trim() || strings.join(" ").trim();
    if (cleaned) pageTexts.push(cleaned);

    onProgress?.({
      stage: "reading_pdf",
      progress: 10 + Math.round((i / pageCount) * 35),
      message: `Reading PDF page ${i} of ${pageCount}...`,
    });
  }

  const combinedText = pageTexts.join("\n\n").trim();
  const meaningfulChars = combinedText.replace(/\s+/g, "").length;

  // Normal text-based PDF: return PDF.js text directly
  if (meaningfulChars >= MIN_EMBEDDED_TEXT_CHARS) {
    onProgress?.({
      stage: "done",
      progress: 100,
      message: `Extracted text from ${pageCount} PDF page(s) using PDF.js.`,
    });
    return {
      text: combinedText,
      method: "pdfjs_text",
      pageCount,
    };
  }

  // Scanned PDF fallback: render pages to canvas and run Tesseract.js OCR
  const pagesToOcr = Math.min(pageCount, MAX_OCR_PDF_PAGES);
  const { createWorker } = await import("tesseract.js");
  const ocrTexts: string[] = [];

  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        // Fine-grained progress inside active page handled below
      }
    },
  });

  try {
    for (let i = 1; i <= pagesToOcr; i++) {
      onProgress?.({
        stage: "ocr_page",
        progress: 45 + Math.round(((i - 1) / pagesToOcr) * 50),
        message: `Running OCR on scanned PDF page ${i} of ${pagesToOcr}...`,
      });

      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) continue;

      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      const recognized = (result.data?.text || "").trim();
      if (recognized) ocrTexts.push(recognized);
    }
  } finally {
    await worker.terminate();
  }

  onProgress?.({
    stage: "done",
    progress: 100,
    message: `Completed OCR on ${pagesToOcr} scanned PDF page(s) using Tesseract.js.`,
  });

  return {
    text: ocrTexts.join("\n\n").trim(),
    method: "pdfjs_tesseract_ocr",
    pageCount,
  };
}

/**
 * Extracts text from a JPG or PNG resume image using Tesseract.js OCR.
 */
async function extractFromImage(
  file: File,
  onProgress?: (update: OcrProgressUpdate) => void
): Promise<OcrExtractionResult> {
  onProgress?.({ stage: "ocr_image", progress: 10, message: "Initializing OCR engine..." });

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.({
          stage: "ocr_image",
          progress: 20 + Math.round(m.progress * 75),
          message: `Recognizing text from image (${Math.round(m.progress * 100)}%)...`,
        });
      }
    },
  });

  try {
    const result = await worker.recognize(file);
    const text = (result.data?.text || "").trim();
    onProgress?.({
      stage: "done",
      progress: 100,
      message: "Completed image OCR using Tesseract.js.",
    });
    return {
      text,
      method: "tesseract_image_ocr",
      pageCount: 1,
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Dispatches real text extraction / OCR based on uploaded file type (PDF, JPG, PNG).
 * Never returns fake or dummy text.
 */
export async function extractResumeFileText(
  file: File,
  onProgress?: (update: OcrProgressUpdate) => void
): Promise<OcrExtractionResult> {
  const lowerName = (file.name || "").toLowerCase();
  if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
    return extractFromPdf(file, onProgress);
  }
  return extractFromImage(file, onProgress);
}
