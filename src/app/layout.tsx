import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import "./globals.css";
import "./motion.css";

const rubik = Rubik({
  variable: "--font-rubik",
  // Names, notes and job titles can be in Ukrainian too.
  subsets: ["latin", "latin-ext", "cyrillic"],
});

export const metadata: Metadata = {
  title: "JAT",
  description: "Keep track of your job search",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${rubik.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
