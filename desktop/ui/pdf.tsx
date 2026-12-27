import { pdfjs } from "react-pdf";
import PdfView from "@/components/detail/pdf-view";

// All of these come with the app.
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
const options = { cMapUrl: "/cmaps/", cMapPacked: true, standardFontDataUrl: "/standard_fonts/", wasmUrl: "/wasm/" };

export default function Pdf(props: Omit<React.ComponentProps<typeof PdfView>, "options">) {
  return <PdfView {...props} options={options} />;
}
