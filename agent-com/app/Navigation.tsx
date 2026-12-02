"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navigation() {
  const chemin = usePathname();
  return (
    <nav className="onglets">
      <Link href="/" className={chemin === "/" ? "actif" : ""}>Générer</Link>
      <Link href="/validation" className={chemin.startsWith("/validation") ? "actif" : ""}>Valider</Link>
    </nav>
  );
}
