import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppStateProvider } from "@/components/app-state";
import { ChunkPreviewDialog } from "@/components/chunk-preview";
import { Header } from "@/components/shell/header";
import { MobileNav, Sidebar } from "@/components/shell/sidebar";
import { TracePanel } from "@/components/shell/trace-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Knowledge Assistant · Concept demo by Graftsoft",
  description:
    "A support assistant demo with hybrid search, local reranking, tool calling, evals and a trace panel. Built by Graftsoft.",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#fbfbfd" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="h-dvh overflow-hidden">
        <TooltipProvider delayDuration={300}>
          <AppStateProvider>
            <div className="flex h-full">
              <Sidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <Header />
                <div className="flex min-h-0 flex-1">
                  <main className="min-w-0 flex-1 overflow-hidden">{children}</main>
                  <TracePanel />
                </div>
                <MobileNav />
              </div>
            </div>
            <ChunkPreviewDialog />
          </AppStateProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
