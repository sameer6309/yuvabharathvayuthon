import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { YuvaProvider } from "@/context/YuvaContext";
import { ToastViewport } from "@/components/ui/ToastViewport";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Yuva Bharath — From Student Potential to Real Opportunities",
    template: "%s | Yuva Bharath",
  },
  description:
    "Login-first Indian career intelligence platform connecting student skill evidence, Career Digital Twins, and privacy-respecting opportunities.",
  keywords: [
    "Yuva Bharath",
    "Career Digital Twin",
    "Student Skills",
    "Internships India",
    "Verified Evidence",
  ],
  openGraph: {
    title: "Yuva Bharath — From Student Potential to Real Opportunities",
    description:
      "Discover your career path, build practical skill evidence, and connect with verified opportunities.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="min-h-screen bg-[#F5F8FC] text-[#10283F] antialiased">
        <YuvaProvider>
          {children}
          <ToastViewport />
        </YuvaProvider>
      </body>
    </html>
  );
}
