import * as React from "react";

// Every page under /es is in Spanish. The root layout's <html lang="en"> is shared by the whole site, so this
// wrapper marks its part lang="es" (WCAG 3.1.2, language of parts), and the inline script sets the document's own
// language before paint, so a screen reader reads the page title and everything else in a Spanish voice (3.1.1).
const SET_LANG = `document.documentElement.lang="es";`;

export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="es">
      <script dangerouslySetInnerHTML={{ __html: SET_LANG }} />
      {children}
    </div>
  );
}
