import "./globals.css";

export const metadata = { title: "Studio de posts · biped", description: "Les posts du challenge, préparés par l'agent et validés par biped." };
export const viewport = { themeColor: "#050816" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
