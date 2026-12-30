import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { SiteHeader } from "@/components/chrome/site-header";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

const DESCRIPTION =
  "Open a Packet Tracer file and PathVector VE finds misconfigurations and security gaps in each Cisco IOS device, with the evidence lines and the fix. It runs in your browser.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "VE (Virtual Edition) | PathVector", template: "%s | VE (Virtual Edition)" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: "VE (Virtual Edition) | PathVector", description: DESCRIPTION, type: "website", siteName: "PathVector", images: ["/shots/workbench-dark.png"] },
  twitter: { card: "summary_large_image", title: "VE (Virtual Edition) | PathVector", description: DESCRIPTION, images: ["/shots/workbench-dark.png"] },
};

// Applies the saved theme before the first paint, so light users see no dark flash.
const THEME_SCRIPT = `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="absolute top-2 left-2 z-50 -translate-y-16 rounded-md bg-cyan px-4 py-2 font-semibold text-on-cyan focus:translate-y-0">
          Skip to content
        </a>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
