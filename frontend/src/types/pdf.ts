export interface PdfPageMeta {
  index: number;
  page: number;
  width: number;
  height: number;
  rotate: number;
}

export interface PdfOutlineItem {
  title: string;
  page: number;
  level: number;
}

export interface PdfDocumentMeta {
  title: string;
  filename: string;
  pageCount: number;
  defaultWidth: number;
  defaultHeight: number;
  outlines: PdfOutlineItem[];
  pages: PdfPageMeta[];
}
