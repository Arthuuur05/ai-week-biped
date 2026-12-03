import { COOKIE, empreinte } from "@/lib/acces";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { motDePasse } = await req.json().catch(() => ({}));
  const attendu = process.env.STUDIO_MOT_DE_PASSE?.trim();
  if (!attendu) return Response.json({ ok: true });
  await new Promise((r) => setTimeout(r, 400)); // freine les essais en rafale
  if (typeof motDePasse !== "string" || motDePasse.trim() !== attendu) return Response.json({ erreur: "Mot de passe incorrect" }, { status: 401 });
  const r = Response.json({ ok: true });
  r.headers.append("set-cookie", `${COOKIE}=${await empreinte(attendu)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`);
  return r;
}
