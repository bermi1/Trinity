// Turns a one-page A4 HTML document (the invoice) into a real PDF file, in the browser,
// so a phone can save or share it in one tap (no print dialog, no pop-up).

const wait = ms => new Promise(r => setTimeout(r, ms));

export async function htmlToPdfBlob(html) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  // Off screen at a desktop width, so the phone's small screen does not squeeze the layout.
  Object.assign(f.style, { position: 'fixed', left: '-10000px', top: '0', width: '900px', height: '1300px', border: '0', opacity: '0', pointerEvents: 'none' });
  document.body.appendChild(f);
  try {
    const d = f.contentDocument;
    d.open(); d.write(html); d.close();
    await new Promise(r => { if (d.readyState === 'complete') r(); else f.onload = () => r(); setTimeout(r, 4000); });
    try { if (d.fonts && d.fonts.ready) await Promise.race([d.fonts.ready, wait(3000)]); } catch { /* fonts are optional */ }
    await Promise.all([...d.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); })));
    await wait(150);
    d.querySelectorAll('.bar').forEach(b => b.remove());
    const page = d.querySelector('.page') || d.body;
    page.style.margin = '0';
    const canvas = await html2canvas(page, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 900 });
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    return pdf.output('blob');
  } finally {
    f.remove();
  }
}

// Saves a blob as a file: a real download on phones and computers.
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// The phone's share sheet (WhatsApp, email, Files…) with the PDF attached, when the phone supports it.
export function canShareFile() {
  try { return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] }); } catch { return false; }
}
