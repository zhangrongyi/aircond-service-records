import sharp from "sharp";

/** Drawn stand-ins for the demo. They are labelled DEMO so nobody mistakes them for a customer's car. */
const frame = (inner: string, floor = true) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
  <rect width="1200" height="900" fill="#c9d3dc"/><rect width="1200" height="600" fill="#dde5ec"/>
  ${floor ? `<path d="M0 640H1200V900H0Z" fill="#a9b5c0"/><path d="M90 900 190 640M1110 900 1010 640" stroke="#f0c53a" stroke-width="12"/>` : ""}
  ${inner}<text x="1160" y="70" text-anchor="end" font-family="Arial" font-weight="700" font-size="40" fill="#5b6a78">DEMO</text></svg>`);
const wheel = (x: number) => `<circle cx="${x}" cy="665" r="82" fill="#1c2126"/><circle cx="${x}" cy="665" r="50" fill="#aeb8c1"/><circle cx="${x}" cy="665" r="14" fill="#59636c"/>`;
const plate = (y: number, p: string) => `<rect x="475" y="${y}" width="250" height="58" rx="6" fill="#111"/><text x="600" y="${y + 43}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="42" fill="#fff">${p}</text>`;

const side = (c: string, flip: boolean) => frame(`<g ${flip ? 'transform="translate(1200 0) scale(-1 1)"' : ""}><ellipse cx="600" cy="752" rx="500" ry="26" fill="#8995a0"/>
  <path d="M112 640c-6-90 10-140 80-156l150-28c70-86 130-126 250-130 150-4 220 40 300 134l130 28c60 14 74 70 66 152Z" fill="${c}"/>
  <path d="M390 456c50-62 92-86 176-90v96ZM600 365c110 0 160 28 220 97H600Z" fill="#22303c"/><path d="M585 370V636M150 560H1060" stroke="#0003" stroke-width="5" fill="none"/>
  <rect x="620" y="505" width="70" height="12" rx="6" fill="#0005"/><path d="M1012 500l64 14v36h-50Z" fill="#fff3c4"/><path d="M126 520h42v46h-52Z" fill="#c8372d"/>${wheel(310)}${wheel(880)}</g>`);
const face = (c: string, p: string, rear: boolean) => frame(`<ellipse cx="600" cy="752" rx="380" ry="26" fill="#8995a0"/>
  <rect x="265" y="620" width="105" height="130" rx="24" fill="#1c2126"/><rect x="830" y="620" width="105" height="130" rx="24" fill="#1c2126"/>
  <path d="M250 700V520c0-50 20-70 70-80l70-120c16-30 40-40 76-40h268c36 0 60 10 76 40l70 120c50 10 70 30 70 80v180Z" fill="${c}"/>
  <path d="M385 440l54-98c8-14 20-20 38-20h246c18 0 30 6 38 20l54 98Z" fill="#22303c"/>
  ${rear ? `<path d="M270 500h120v64H270ZM810 500h120v64H810Z" fill="#c8372d"/>${plate(520, p)}<rect x="270" y="630" width="660" height="50" rx="14" fill="#0003"/>`
    : `<path d="M275 510l130 16v46H285ZM925 510l-130 16v46h120Z" fill="#fff3c4"/><rect x="440" y="520" width="320" height="50" rx="12" fill="#1b252e"/>${plate(610, p)}`}`);
const engine = (clean: boolean) => {
  const dirt = clean ? "" : Array.from({ length: 70 }, (_, i) => `<circle cx="${130 + ((i * 197) % 940)}" cy="${150 + ((i * 131) % 610)}" r="${8 + ((i * 7) % 22)}" fill="#5a4326" opacity=".3"/>`).join("");
  return frame(`<path d="M60 100H1140L1090 830H110Z" fill="#39434c"/><rect x="140" y="720" width="920" height="80" rx="10" fill="${clean ? "#93a0ab" : "#6b6a60"}"/>
  ${Array.from({ length: 28 }, (_, i) => `<path d="M${165 + i * 32} 728v64" stroke="#4b555e" stroke-width="5"/>`).join("")}
  <rect x="390" y="240" width="380" height="330" rx="22" fill="${clean ? "#262d33" : "#2d2a25"}"/><rect x="430" y="290" width="300" height="60" rx="10" fill="#0a5fbd"/><path d="M450 400h260M450 450h260M450 500h260" stroke="#56616b" stroke-width="14"/>
  <rect x="850" y="200" width="210" height="150" rx="10" fill="#1a1f24"/><rect x="875" y="180" width="40" height="28" fill="#c8372d"/><rect x="995" y="180" width="40" height="28" fill="#20262b"/>
  <circle cx="240" cy="560" r="86" fill="${clean ? "#c3ccd4" : "#857c6c"}"/><circle cx="240" cy="560" r="48" fill="#59636c"/><path d="M320 540C420 640 700 660 900 620S1060 460 960 350" fill="none" stroke="${clean ? "#b9c4cd" : "#7c7567"}" stroke-width="24"/>
  <rect x="140" y="190" width="170" height="190" rx="26" fill="#e6e2d0"/>${dirt}`, false);
};
const part = (fresh: boolean) => frame(`<rect x="200" y="230" width="800" height="440" rx="18" fill="${fresh ? "#c6d0d9" : "#837a6b"}"/>
  ${Array.from({ length: 17 }, (_, i) => `<path d="M225 ${255 + i * 24}H975" stroke="${fresh ? "#7d8b98" : "#51493c"}" stroke-width="9"/>`).join("")}
  <rect x="165" y="210" width="44" height="480" rx="14" fill="${fresh ? "#9fadb9" : "#665e51"}"/><rect x="991" y="210" width="44" height="480" rx="14" fill="${fresh ? "#9fadb9" : "#665e51"}"/>
  ${fresh ? "" : '<path d="M620 420c60-30 110 20 80 70s-130 20-80-70Z" fill="#2c4a2f"/>'}`);

export async function demoArt(colour: string, plateText: string) {
  const svgs = { front: face(colour, plateText, false), rear: face(colour, plateText, true), left: side(colour, true), right: side(colour, false),
    engine_before: engine(false), engine_after: engine(true), part_old: part(false), part_new: part(true) };
  return Object.fromEntries(await Promise.all(Object.entries(svgs).map(async ([k, v]) => [k, await sharp(v).jpeg({ quality: 88 }).toBuffer()]))) as Record<keyof typeof svgs, Buffer>;
}
