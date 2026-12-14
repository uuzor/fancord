import type { Metadata, Viewport } from "next";
import "./transitions.css";
import "./globals.css";
import "./redesign.css";
import { ToastProvider } from "@/components/transitions/Toast";

export const metadata: Metadata = {
  title: "Alex Rivera — Design Engineer",
  description:
    "Portfolio of Alex Rivera, a design engineer building calm, fast, accessible products. A Next.js template with 38 production-ready transitions from transitions.dev.",
  authors: [{ name: "Alex Rivera" }],
  openGraph: {
    title: "Alex Rivera — Design Engineer",
    description:
      "A portfolio template built on Next.js with every transition from transitions.dev.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1eee6" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0b" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('portfolio-theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;document.documentElement.dataset.reduceMotion=localStorage.getItem('portfolio-reduce-motion')==='true'?'true':'false'}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="redesign">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
