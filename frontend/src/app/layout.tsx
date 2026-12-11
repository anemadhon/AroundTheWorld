import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { ProfileProvider } from "@/context/ProfileContext";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fredoka",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "AroundTheWorld — Belajar Bendera Dunia (Android TV)",
  description:
    "Aplikasi pembelajaran bendera seluruh dunia bilingual (ID/EN) untuk anak usia 3-7 tahun di Android TV.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="antialiased">
        <ProfileProvider>{children}</ProfileProvider>
      </body>
    </html>
  );
}
