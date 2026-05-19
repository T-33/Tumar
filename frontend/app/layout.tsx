import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tumar — LLM Firewall for Sovereign AI",
  description: "Protect local LLMs from prompt injection, jailbreak, and PII leaks. One line of code. OpenAI-compatible.",
  openGraph: {
    title: "Tumar — LLM Firewall for Sovereign AI",
    description: "The AI firewall built in Kazakhstan, for Kazakhstan.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" style={{ background: "#0a0a0b" }}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
