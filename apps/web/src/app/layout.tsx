import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "SupplyUSA — Smart Product Reviews & AI Shopping Assistant",
  description:
    "Expert buying guides, verified product specs, pros & cons, and an intelligent AI shopping assistant to help you choose the right product.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth" suppressHydrationWarning>
      <head>
        <Script id="supplyusa-theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('supplyusa-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`}
        </Script>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,400&family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FDFBF6] text-[#5E5849] font-sans selection:bg-[#A68A56]/20 selection:text-[#26231E]">
        {children}
      </body>
    </html>
  );
}
