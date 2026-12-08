import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppStateProvider } from "@/components/app-state";
import { Header } from "@/components/shell/header";
import { ToastView } from "@/components/shell/toast";
import { TracePanel } from "@/components/shell/trace-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Floor Planner · Concept demo by Graftsoft",
  description:
    "Edit an apartment floor plan by text. The model calls typed operations, code computes the geometry and a validator checks every change. 2D and 3D views, evals and a trace panel.",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#fbfbfd" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="h-dvh overflow-hidden">
        <TooltipProvider delayDuration={300}>
          <AppStateProvider>
            <div className="flex h-full flex-col">
              <Header />
              <div className="flex min-h-0 flex-1">
                <main className="min-w-0 flex-1 overflow-hidden">{children}</main>
                <TracePanel />
              </div>
            </div>
            <ToastView />
          </AppStateProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
