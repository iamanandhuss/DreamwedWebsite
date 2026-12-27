import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";

/**
 * Converts cross-origin or relative image URLs inside a cloned DOM tree
 * to data URLs when possible so html-to-image never blanks them due to CORS.
 */
async function inlineImagesInClone(rootEl) {
  const imgs = Array.from(rootEl.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute("src");
      if (!src || src.startsWith("data:") || src.startsWith("blob:")) return;
      try {
        const res = await fetch(src, { mode: "cors" });
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (typeof dataUrl === "string") {
          img.setAttribute("src", dataUrl);
        }
      } catch {
        // Fallback: keep original src with anonymous crossOrigin
        img.setAttribute("crossorigin", "anonymous");
      }
    })
  );
}

/**
 * Wait until all <img> tags inside container have finished decoding.
 */
async function waitForImages(rootEl) {
  const imgs = Array.from(rootEl.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, 3500);
        img.addEventListener(
          "load",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
        img.addEventListener(
          "error",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
    })
  );
}

/**
 * Exports one or more DOM page sections into a multi-page A4 Portrait PDF file.
 * Clones each section into an off-screen A4 Desktop-width (794px x 1123px) stage
 * so mobile phones generate identical crystal-clear A4 pages without mobile wrapping.
 */
export async function exportElementsToA4Pdf({
  elements,
  filename = "Dreamwed_Document.pdf",
  title = "",
  backgroundColor = "#FAF8F5",
  fixedPageHeight = true,
  returnBlob = false,
  onProgress
}) {
  const validElements = (elements || []).filter(Boolean);
  if (validElements.length === 0) {
    throw new Error("No printable pages found to export.");
  }

  // Wait for fonts so Cormorant Garamond / Playfair / Inter are ready
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  const stageStyle = document.createElement("style");
  stageStyle.textContent = `
    .pdf-a4-stage .sm\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .pdf-a4-stage .sm\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
    .pdf-a4-stage .md\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .pdf-a4-stage .md\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
    .pdf-a4-stage .sm\\:flex-row { flex-direction: row !important; }
    .pdf-a4-stage .sm\\:block { display: block !important; }
    .pdf-a4-stage .sm\\:inline-block { display: inline-block !important; }
    .pdf-a4-stage .sm\\:inline { display: inline !important; }
    .pdf-a4-stage .sm\\:p-14 { padding: 3.5rem !important; }
    .pdf-a4-stage .sm\\:p-9 { padding: 2.25rem !important; }
    .pdf-a4-stage .sm\\:gap-7 { gap: 1.75rem !important; }
  `;
  document.head.appendChild(stageStyle);

  const stageHost = document.createElement("div");
  stageHost.className = "pdf-a4-stage";
  stageHost.setAttribute("aria-hidden", "true");
  stageHost.style.position = "fixed";
  stageHost.style.left = "-10000px";
  stageHost.style.top = "0";
  stageHost.style.width = "794px";
  stageHost.style.zIndex = "-1";
  stageHost.style.pointerEvents = "none";
  stageHost.style.background = backgroundColor;
  document.body.appendChild(stageHost);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true
  });

  const docTitle = title || filename.replace(/\.pdf$/i, "").replace(/_/g, " ");
  try {
    pdf.setProperties({
      title: docTitle,
      subject: "Wedding Photography Proposal",
      author: "Dreamwed Stories",
      creator: "Dreamwed Stories"
    });
  } catch {}

  const a4WidthMm = 210;
  const a4HeightMm = 297;

  try {
    for (let i = 0; i < validElements.length; i++) {
      if (typeof onProgress === "function") {
        onProgress(i + 1, validElements.length);
      }

      const sourceEl = validElements[i];
      const clone = sourceEl.cloneNode(true);

      // Remove controls & edit inputs inside clone
      clone.querySelectorAll(".no-print, .print\\:hidden").forEach((n) => n.remove());
      clone.querySelectorAll(".hidden.print\\:block").forEach((n) => {
        n.classList.remove("hidden");
        n.style.display = "block";
      });
      clone.querySelectorAll(".hidden.print\\:inline-block").forEach((n) => {
        n.classList.remove("hidden");
        n.style.display = "inline-block";
      });
      clone.querySelectorAll(".hidden.print\\:inline").forEach((n) => {
        n.classList.remove("hidden");
        n.style.display = "inline";
      });

      // Normalize backdrop blur (can wash out in raster capture) and force A4 stage size
      clone.querySelectorAll(".backdrop-blur-md").forEach((el) => {
        el.style.backdropFilter = "none";
        el.style.webkitBackdropFilter = "none";
      });

      // Replace form input values visually for invoice/text inputs if any remain visible
      clone.querySelectorAll("input, textarea").forEach((inp) => {
        if (inp.type === "hidden" || inp.type === "file") return;
        const val = inp.value || inp.getAttribute("value") || "";
        const span = document.createElement("span");
        span.textContent = val;
        span.className = inp.className;
        span.style.display = "inline-block";
        span.style.border = "none";
        span.style.background = "transparent";
        if (inp.parentNode) {
          inp.parentNode.replaceChild(span, inp);
        }
      });

      clone.style.width = "794px";
      clone.style.maxWidth = "794px";
      clone.style.margin = "0";
      clone.style.borderRadius = "0";
      clone.style.boxShadow = "none";
      clone.style.backgroundColor = backgroundColor;
      if (fixedPageHeight) {
        clone.style.minHeight = "1123px";
        clone.style.height = "1123px";
        clone.style.maxHeight = "1123px";
        clone.style.overflow = "hidden";
      } else {
        clone.style.minHeight = "1123px";
        clone.style.height = "auto";
      }

      stageHost.innerHTML = "";
      stageHost.appendChild(clone);

      await inlineImagesInClone(clone);
      await waitForImages(clone);
      // Let browser settle fonts/layout
      await new Promise((r) => setTimeout(r, 80));

      let dataUrl;
      try {
        dataUrl = await toJpeg(clone, {
          quality: 0.92,
          pixelRatio: 2,
          backgroundColor,
          cacheBust: true,
          width: 794,
          height: fixedPageHeight ? 1123 : Math.max(1123, clone.scrollHeight),
          style: {
            margin: "0",
            transform: "none"
          }
        });
      } catch (captureErr) {
        // Retry at lower pixelRatio for memory-constrained mobile/in-app browsers (e.g. Muse)
        console.warn("High-DPI capture failed, retrying at 1.25x:", captureErr);
        dataUrl = await toJpeg(clone, {
          quality: 0.85,
          pixelRatio: 1.25,
          backgroundColor,
          cacheBust: false,
          width: 794,
          height: fixedPageHeight ? 1123 : Math.max(1123, clone.scrollHeight),
          style: {
            margin: "0",
            transform: "none"
          }
        });
      }

      const renderedHeightPx = fixedPageHeight
        ? 1123
        : Math.max(1123, clone.scrollHeight);
      const imgHeightMm = (renderedHeightPx * a4WidthMm) / 794;

      if (i > 0) pdf.addPage("a4", "portrait");

      if (fixedPageHeight || imgHeightMm <= a4HeightMm + 1) {
        pdf.addImage(dataUrl, "JPEG", 0, 0, a4WidthMm, a4HeightMm, undefined, "FAST");
      } else {
        // Long single-document report: slice vertically across A4 pages cleanly
        let remainingMm = imgHeightMm;
        let offsetY = 0;
        pdf.addImage(dataUrl, "JPEG", 0, offsetY, a4WidthMm, imgHeightMm, undefined, "FAST");
        remainingMm -= a4HeightMm;
        while (remainingMm > 2) {
          offsetY -= a4HeightMm;
          pdf.addPage("a4", "portrait");
          pdf.addImage(dataUrl, "JPEG", 0, offsetY, a4WidthMm, imgHeightMm, undefined, "FAST");
          remainingMm -= a4HeightMm;
        }
      }
    }

    if (returnBlob) {
      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
      return { blob, url, filename };
    }

    pdf.save(filename);
    return true;
  } finally {
    stageHost.remove();
    stageStyle.remove();
  }
}
