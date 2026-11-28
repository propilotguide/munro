import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import { StoreProvider } from "@/lib/store";
import { PlanProvider } from "@/lib/plan-store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Munro",
  description: "One summit at a time. Training that fits your real calendar.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, title: "Munro", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f2f3f0", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PlanProvider>
          <StoreProvider>
            <div className="app">{children}</div>
          </StoreProvider>
        </PlanProvider>
      </body>
    </html>
  );
}
