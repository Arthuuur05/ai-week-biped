// Rédaction des posts. L'IA reçoit uniquement les faits calculés par le code et l'idée choisie :
// elle ne calcule rien et ne doit citer aucun chiffre absent des faits.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { getVercelOidcToken } from "@vercel/oidc";
import type { FaitsDuJour } from "./faits";
import { faitsPour, type Idee } from "./idees";

export type Brouillon = { idee: string; titre: string; texte: string; faits: unknown };

const MODELE = "claude-opus-5-5";
const MODELE_PASSERELLE = "anthropic/claude-opus-5.5"; // même modèle via l'AI Gateway de Vercel

const Sortie = z.object({ titre: z.string(), texte: z.string() });

const CONSIGNES = `Tu écris les posts du fil d'actualité d'un challenge sportif d'entreprise sur l'appli biped.
Ces posts sont publiés en pleine journée (vers midi ou en milieu d'après-midi) pour animer la compétition entre équipes.
biped publie déjà un bilan chaque soir : ne fais pas de récapitulatif de fin de journée, crée de l'envie et de l'émulation pour la suite de la journée.
Règles :
- Français, tutoiement collectif ("vous"), ton positif et sportif, 2 à 4 emojis maximum.
- 40 à 90 mots, sauf le bilan à mi-parcours : 120 à 180 mots.
- Utilise uniquement les chiffres fournis dans les faits. N'invente aucun chiffre, aucun nom, aucun événement.
- Ne nomme jamais une personne : parle des équipes, ou de "un membre de l'équipe X" si le fait le dit ainsi. Si un prénom est fourni dans les faits, tu peux l'utiliser.
- Traduis en français les noms de sport en anglais (Swim = natation, Ride = vélo, WeightTraining = musculation…).
- Termine par une invitation à l'action.
- titre : 3 à 8 mots, sans emoji.`;

// Deux façons d'accéder à Claude :
// - "anthropic" : une clé ANTHROPIC_API_KEY ;
// - "passerelle" : l'AI Gateway de Vercel, sans clé à gérer (jeton OIDC fourni par Vercel en ligne,
//   ou AI_GATEWAY_API_KEY), facturé sur les crédits AI Gateway du compte Vercel.
export function acces(): "anthropic" | "passerelle" | null {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL) return "passerelle";
  return null;
}

export function iaDisponible() {
  return acces() !== null;
}

const JSON_ATTENDU = `\nRéponds uniquement avec un objet JSON {"titre": "...", "texte": "..."}, sans rien autour.`;

function contexte(f: FaitsDuJour, idee: Idee, dejaPublies: string[], aRemplacer?: string) {
  return JSON.stringify(
    {
      challenge: f.challenge,
      jour: `${f.numeroJour} sur ${f.dureeJours}`,
      idee: idee.nom,
      consigne: idee.consigne,
      faits: faitsPour(idee, f.faits).map((x) => ({ titre: x.titre, chiffres: x.chiffres })),
      posts_recents_a_ne_pas_repeter: dejaPublies.slice(-6),
      ...(aRemplacer ? { version_refusee_a_ne_pas_reprendre: aRemplacer, demande: "Propose une version nettement différente : autre accroche, autre angle, autre structure." } : {}),
    },
    null,
    2,
  );
}

export async function rediger(f: FaitsDuJour, idee: Idee, dejaPublies: string[], aRemplacer?: string): Promise<Brouillon> {
  const faits = faitsPour(idee, f.faits);
  const mode = acces();
  if (!mode) return brouillonSansIA(f, idee);

  if (mode === "passerelle") {
    const client = new Anthropic({
      apiKey: process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken()),
      baseURL: "https://ai-gateway.vercel.sh",
    });
    const r = await client.messages.create({
      model: MODELE_PASSERELLE,
      max_tokens: 4000,
      system: CONSIGNES + JSON_ATTENDU,
      messages: [{ role: "user", content: contexte(f, idee, dejaPublies, aRemplacer) }],
    });
    const brut = r.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const json = brut.slice(brut.indexOf("{"), brut.lastIndexOf("}") + 1);
    const sortie = Sortie.safeParse(json ? JSON.parse(json) : null);
    if (!sortie.success) throw new Error("La rédaction a échoué pour l'idée " + idee.nom);
    return { idee: idee.id, ...sortie.data, faits };
  }

  const client = new Anthropic();
  const r = await client.messages.parse({
    model: MODELE,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(Sortie) },
    system: CONSIGNES,
    messages: [{ role: "user", content: contexte(f, idee, dejaPublies, aRemplacer) }],
  });
  if (r.stop_reason === "refusal" || !r.parsed_output) throw new Error("La rédaction a échoué pour l'idée " + idee.nom);
  return { idee: idee.id, ...r.parsed_output, faits };
}

// Sans clé API : un brouillon simple qui liste les faits, pour tester l'interface de bout en bout.
function brouillonSansIA(f: FaitsDuJour, idee: Idee): Brouillon {
  const faits = faitsPour(idee, f.faits);
  const lignes = faits
    .filter((x) => x.id !== "compte_a_rebours" || idee.id === "cause")
    .map((x) => `• ${x.titre} (${Object.entries(x.chiffres).map(([k, v]) => `${k.replaceAll("_", " ")} : ${v}`).join(", ")})`);
  return {
    idee: idee.id,
    titre: idee.nom,
    texte: `Brouillon sans IA (la clé Claude n'est pas encore configurée). Faits retenus pour ce post :\n${lignes.join("\n")}`,
    faits,
  };
}
