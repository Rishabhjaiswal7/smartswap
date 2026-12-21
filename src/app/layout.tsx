import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Swiggy · Smart Swap — Cart-Level Food Substitution Prototype',
  description:
    'FoodForThought 2.0 working prototype: Swiggy-themed web app powered by Swiggy MCP server & Smart Swap nutrition comparison engine.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F4F5F7] text-[#02060C]">
        {children}
      </body>
    </html>
  );
}
