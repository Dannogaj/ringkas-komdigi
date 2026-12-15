import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ringkas Artikel — Peringkas Berita dan Siaran Pers",
  description: "Ringkas artikel, berita, dan siaran pers dari situs publik dalam hitungan detik.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0F2C59" };

// Dijalankan sebelum render agar tidak ada kedipan tema.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
