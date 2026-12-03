// Protège tout le Studio et ses API derrière le mot de passe d'équipe.
// Restent ouverts : la page de connexion, et /api/slack (chaque clic y est vérifié par la signature Slack).
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, empreinte } from "@/lib/acces";

// Serveurs autorisés sans mot de passe : le back-office biped (BIPED_CLE) et la tâche planifiée Vercel (CRON_SECRET).
function cleServeur(req: NextRequest) {
  const jeton = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const cles = [process.env.BIPED_CLE, process.env.CRON_SECRET].map((c) => c?.trim()).filter(Boolean);
  return !!jeton && cles.includes(jeton) && ["/api/donnees", "/api/proposer"].includes(req.nextUrl.pathname);
}

export async function middleware(req: NextRequest) {
  if (cleServeur(req)) return NextResponse.next();
  if (req.nextUrl.pathname === "/api/donnees" && !process.env.BIPED_CLE?.trim()) return Response.json({ erreur: "BIPED_CLE non configurée" }, { status: 503 });
  const mdp = process.env.STUDIO_MOT_DE_PASSE?.trim();
  if (!mdp) return NextResponse.next(); // pas encore de mot de passe : Studio ouvert (à éviter en ligne)
  if (req.cookies.get(COOKIE)?.value === (await empreinte(mdp))) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ erreur: "Connexion requise" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/connexion";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!connexion|api/connexion|api/slack|_next/|favicon|icon).*)"],
};
