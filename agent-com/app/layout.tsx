import "./globals.css";
import Link from "next/link";
import Logo from "./Logo";
import Navigation from "./Navigation";

export const metadata = { title: "biped · agent de com" };
export const viewport = { themeColor: "#050816" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="barre">
          <div className="int">
            <Link href="/" className="marque">
              <Logo hauteur={26} />
              <small>agent de com</small>
            </Link>
            <Navigation />
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
