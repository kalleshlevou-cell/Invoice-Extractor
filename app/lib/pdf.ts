export interface PreparedDocument {
  previewDataUrls: string[];
  uploadFiles: File[];
  totalPages: number;
  truncatedPages: boolean;
}

const MAX_PDF_PAGES = 5;

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file for preview'));
    reader.readAsDataURL(blob);
  });
}

export async function prepareDocumentForExtraction(
  file: File
): Promise<PreparedDocument> {
  const isPdf =
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    const dataUrl = await readBlobAsDataUrl(file);
    return {
      previewDataUrls: [dataUrl],
      uploadFiles: [file],
      totalPages: 1,
      truncatedPages: false,
    };
  }

  // Dynamic import keeps pdfjs-dist out of SSR bundles (avoids DOMMatrix errors)
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pagesToRender = Math.min(totalPages, MAX_PDF_PAGES);
  const previewDataUrls: string[] = [];
  const uploadFiles: File[] = [];

  for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
    const page = await pdf.getPage(pageNum);
    // 1.2 scale — enough for clean OCR, keeps payload small and fast
    const viewport = page.getViewport({ scale: 1.2 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize canvas context for PDF rendering');
    }

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      canvas,
      viewport,
    }).promise;

    // JPEG at 0.85 — 5x smaller than PNG, fast to upload, still readable by AI
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error(`Failed to render PDF page ${pageNum}`));
        },
        'image/jpeg',
        0.85
      );
    });

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const pageFile = new File(
      [blob],
      `${file.name.replace(/\.pdf$/i, '')}-page-${pageNum}.jpg`,
      { type: 'image/jpeg' }
    );

    previewDataUrls.push(dataUrl);
    uploadFiles.push(pageFile);
  }

  return {
    previewDataUrls,
    uploadFiles,
    totalPages,
    truncatedPages: totalPages > MAX_PDF_PAGES,
  };
}
