import { renderSVG } from "uqr";

/** The QR code on dark pages: bone and ink, like the rest of the site. */
export const screenQr = (url: string) =>
  renderSVG(url, { border: 2, ecc: "M", pixelSize: 8, whiteColor: "#ece7dd", blackColor: "#09090b" });

/** For paper: black on white, the most a cheap printer and an old phone can ask for. */
export const paperQr = (url: string, border = 2) =>
  renderSVG(url, { border, ecc: "Q", pixelSize: 10, whiteColor: "#ffffff", blackColor: "#000000" });
