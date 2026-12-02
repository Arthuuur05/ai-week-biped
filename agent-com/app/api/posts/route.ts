import { listerPosts, modeStockage } from "@/lib/stockage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const challenge = new URL(req.url).searchParams.get("challenge") ?? undefined;
  return Response.json({ posts: await listerPosts({ challenge }), stockage: modeStockage() });
}
