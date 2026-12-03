import "./globals.css";
import { AGENCE, AGENT } from "@/lib/marque";

export const metadata = { title: `${AGENT} · agence ${AGENCE}`, description: `Les posts du challenge biped, préparés par ${AGENT} et validés par l'équipe.` };
export const viewport = { themeColor: "#050816" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
