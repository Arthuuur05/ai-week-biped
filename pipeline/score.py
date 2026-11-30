"""Score de risque de non-renouvellement, explicable : chaque point vient d'une règle lisible.

Le score va de 0 à 100. Poids recalés sur le backtest 2025 -> 2026 (pipeline/backtest.py). Chaque règle déclenchée ajoute ses points et une raison en clair,
pour que l'agent et le commercial sachent toujours pourquoi un client est signalé.
"""
import datetime as dt

REGLES = [
    # (points, raison, test(client, ref))
    (15, "aucune relance ouverte depuis le dernier challenge",
     lambda c, ref: not c["relance_ouverte"]),
    (10, "relance ouverte mais bloquée au premier stade",
     lambda c, ref: c["relance_ouverte"] and float(c["relance_proba"] or 0) <= 0.2),
    (25, "dernier challenge il y a plus de 9 mois",
     lambda c, ref: _jours(c["dernier_achat"], ref) > 270),
    (15, "dernier challenge il y a 4 à 9 mois",
     lambda c, ref: 120 < _jours(c["dernier_achat"], ref) <= 270),
    (15, "aucun contact commercial depuis plus de 90 jours",
     lambda c, ref: not c["dernier_contact_commercial"] or _jours(c["dernier_contact_commercial"], ref) > 90),
    (5, "client d'un seul challenge",
     lambda c, ref: int(c["nb_deals_gagnes"]) == 1),
    (10, "relance précédente perdue",
     lambda c, ref: int(c["relances_perdues"]) > 0),
    (20, "petit montant (moins de 500 €)",
     lambda c, ref: float(c["montant_dernier"] or 0) < 500),
    (10, "moins de 20 % des participants revus dans l'appli après le challenge",
     lambda c, ref: c.get("app_part_vus_apres_fin") not in (None, "") and float(c["app_part_vus_apres_fin"]) < 0.2),
    (5, "moins de 60 % des inscrits actifs pendant le challenge",
     lambda c, ref: c.get("app_taux_activation") not in (None, "") and float(c["app_taux_activation"]) < 0.6),
]


def _jours(iso, ref):
    d = dt.date.fromisoformat(str(iso)[:10])
    return (ref.date() - d).days


def scorer(client, ref):
    raisons, pts = [], 0
    for p, raison, test in REGLES:
        if test(client, ref):
            pts += p
            raisons.append(raison)
    pts = min(pts, 100)
    priorite = "haute" if pts >= 60 else "moyenne" if pts >= 35 else "basse"
    d = dt.date.fromisoformat(client["dernier_achat"])
    anniversaire = d.replace(year=d.year + 1) if not (d.month == 2 and d.day == 29) else d.replace(year=d.year + 1, day=28)
    return dict(score_risque=pts, priorite=priorite, raisons=" ; ".join(raisons),
                relancer_avant=(anniversaire - dt.timedelta(days=60)).isoformat())
