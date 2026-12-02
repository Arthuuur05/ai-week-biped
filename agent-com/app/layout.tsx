import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Agent de com biped" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="barre">
          <div className="int">
            <strong>biped · agent de com</strong>
            <Link href="/">Générer</Link>
            <Link href="/validation">Valider les posts</Link>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
