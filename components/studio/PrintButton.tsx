"use client";

/** Opens the browser's print window. */
export default function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary btn-compact">
      Print
    </button>
  );
}
