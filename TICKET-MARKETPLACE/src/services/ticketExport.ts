/* Export demonstration tickets as PDF (jsPDF, bundled) or PNG (canvas). */
import type { IssuedTicket, Order } from "./store";
import { fmtDate, fmtTime, getEvent, getVenue } from "./catalog";
import { money } from "./pricing";
import { demoModules } from "@/components/site/DemoQR";

const DISCLAIMER = "DEMONSTRATION TICKET — NOT VALID FOR ENTRY. Issued by the Sightline demo marketplace from simulated inventory. No payment was processed. Not issued or authorised by the venue, team, artist or promoter.";

function info(t: IssuedTicket) {
  const e = getEvent(t.eventId)!;
  const v = getVenue(t.venueId)!;
  return { e, v, when: `${fmtDate(e.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${fmtTime(e.time)}` };
}

export async function ticketsPdf(tickets: IssuedTicket[], order?: Order) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  tickets.forEach((t, k) => {
    if (k) doc.addPage();
    const { e, v, when } = info(t);
    const W = 612;
    doc.setFillColor(10, 10, 10);
    doc.roundedRect(56, 56, W - 112, 520, 18, 18, "F");
    doc.setTextColor(250, 250, 247);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("sightline.", 84, 100);
    doc.setFontSize(9);
    doc.setTextColor(251, 191, 36);
    doc.text("DEMO · NOT VALID FOR ENTRY", W - 84, 98, { align: "right" });
    doc.setTextColor(250, 250, 247);
    doc.setFontSize(22);
    doc.text(doc.splitTextToSize(e.title, W - 168), 84, 150);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(200, 200, 196);
    doc.text(when, 84, 210);
    doc.text(`${v.name} · ${v.address}, ${v.city}, ${v.state}`, 84, 228);
    const cells: [string, string][] = t.ga ? [["ADMISSION", t.sectionName], ["LEVEL", t.level], ["TYPE", "General admission"]] : [["SECTION", t.section], ["ROW", t.row], ["SEAT", String(t.seat)]];
    cells.forEach(([l, val], i) => {
      const x = 84 + i * 120;
      doc.setFontSize(8);
      doc.setTextColor(160, 160, 156);
      doc.text(l, x, 270);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(t.ga ? 13 : 24);
      doc.setTextColor(250, 250, 247);
      doc.text(doc.splitTextToSize(val, 110), x, t.ga ? 290 : 298);
      doc.setFont("helvetica", "normal");
    });
    const rows: [string, string][] = [
      ["Price level", t.tierName],
      ["Ticket price", money(t.priceCents, { cents: true })],
      ["Order", t.orderId],
      ["Ticket ID", t.ticketId],
      ["Holder", t.holderName],
      ["Status", "Demo ticket — not valid for entry"],
    ];
    rows.forEach(([l, val], i) => {
      doc.setFontSize(8);
      doc.setTextColor(160, 160, 156);
      doc.text(l.toUpperCase(), 84, 340 + i * 30);
      doc.setFontSize(10.5);
      doc.setTextColor(250, 250, 247);
      doc.text(doc.splitTextToSize(val, 260), 84, 352 + i * 30);
    });
    // QR-style pattern (not a real code)
    const mods = demoModules(t.ticketId, 25);
    const qx = W - 84 - 170,
      qy = 330,
      ms = 170 / 27;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qx, qy, 170, 170, 8, 8, "F");
    doc.setFillColor(10, 10, 10);
    mods.forEach((row, y) => row.forEach((on, x) => on && doc.rect(qx + (x + 1) * ms, qy + (y + 1) * ms, ms, ms, "F")));
    doc.roundedRect(qx + 50, qy + 66, 70, 38, 4, 4, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("DEMO", qx + 85, qy + 88, { align: "center" });
    doc.setFontSize(6.5);
    doc.text("NOT VALID", qx + 85, qy + 98, { align: "center" });
    // watermark
    doc.setTextColor(60, 60, 58);
    doc.setFontSize(54);
    doc.text("DEMO", W / 2, 470, { align: "center", angle: 18 });
    doc.setTextColor(60, 60, 60);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(DISCLAIMER, W - 112), 56, 610);
    if (order) doc.text(`Order total (demo): ${money(order.quote.total, { cents: true })} · ${order.paymentNote}`, 56, 660);
  });
  const name = tickets.length === 1 ? `sightline-DEMO-ticket-${tickets[0].section}-${tickets[0].row}-${tickets[0].seat}.pdf` : `sightline-DEMO-tickets-${tickets[0].orderId}.pdf`;
  doc.save(name);
}

export async function ticketPng(t: IssuedTicket): Promise<Blob> {
  const { e, v, when } = info(t);
  const W = 1080,
    H = 1920;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#0a0a0a";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#fafaf7";
  c.font = "700 64px system-ui, sans-serif";
  c.fillText("sightline.", 90, 170);
  c.fillStyle = "#fbbf24";
  c.font = "700 34px system-ui, sans-serif";
  c.fillText("DEMO · NOT VALID FOR ENTRY", 90, 240);
  c.fillStyle = "#fafaf7";
  c.font = "700 72px system-ui, sans-serif";
  const words = e.title.split(" ");
  let line = "",
    y = 380;
  for (const w of words) {
    if (c.measureText(line + w).width > W - 180) {
      c.fillText(line, 90, y);
      y += 84;
      line = "";
    }
    line += w + " ";
  }
  c.fillText(line, 90, y);
  c.fillStyle = "rgba(250,250,247,.7)";
  c.font = "400 38px system-ui, sans-serif";
  c.fillText(when, 90, y + 80);
  c.fillText(`${v.name}, ${v.city}`, 90, y + 132);
  const cells = t.ga ? [["ADMISSION", "GA"], ["AREA", t.section], ["LEVEL", t.level]] : [["SECTION", t.section], ["ROW", t.row], ["SEAT", String(t.seat)]];
  cells.forEach(([l, val], i) => {
    c.fillStyle = "rgba(250,250,247,.5)";
    c.font = "600 30px system-ui, sans-serif";
    c.fillText(l, 90 + i * 300, y + 260);
    c.fillStyle = "#fafaf7";
    c.font = "700 92px system-ui, sans-serif";
    c.fillText(val, 90 + i * 300, y + 360);
  });
  const mods = demoModules(t.ticketId, 25);
  const qs = 560,
    qx = (W - qs) / 2,
    qy = 1080,
    ms = qs / 27;
  c.fillStyle = "#fff";
  c.fillRect(qx, qy, qs, qs);
  c.fillStyle = "#0a0a0a";
  mods.forEach((row, yy) => row.forEach((on, x) => on && c.fillRect(qx + (x + 1) * ms, qy + (yy + 1) * ms, ms, ms)));
  c.fillRect(qx + qs * 0.3, qy + qs * 0.38, qs * 0.4, qs * 0.24);
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.font = "800 72px system-ui, sans-serif";
  c.fillText("DEMO", W / 2, qy + qs * 0.52);
  c.font = "700 26px system-ui, sans-serif";
  c.fillText("NOT VALID", W / 2, qy + qs * 0.585);
  c.fillStyle = "rgba(250,250,247,.55)";
  c.font = "400 26px system-ui, sans-serif";
  c.fillText(`${t.ticketId}`, W / 2, qy + qs + 60);
  c.fillText(`Order ${t.orderId} · ${money(t.priceCents, { cents: true })}`, W / 2, qy + qs + 100);
  c.font = "400 24px system-ui, sans-serif";
  const disc = DISCLAIMER.match(/.{1,70}(\s|$)/g) || [];
  disc.forEach((l, i) => c.fillText(l.trim(), W / 2, H - 170 + i * 34));
  return new Promise((res) => cv.toBlob((b) => res(b!), "image/png"));
}

export async function saveTicketImage(t: IssuedTicket) {
  const blob = await ticketPng(t);
  const file = new File([blob], `sightline-DEMO-${t.section}-${t.row}-${t.seat}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Sightline demo ticket" });
      return "shared";
    } catch {
      /* fall through to download */
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "downloaded";
}
