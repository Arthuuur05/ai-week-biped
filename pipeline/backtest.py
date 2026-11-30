"""Teste le score sur le passé : on se place au 31/12/2025 avec les seules données connues à cette date,
on score les clients de 2025, puis on regarde lesquels ont vraiment racheté en 2026.

    BIPED_DATA_DIR=... BIPED_SALT=... python3 -m pipeline.backtest

Limites : l'appli ne démarre qu'en juin 2026, le backtest ne teste donc que la partie HubSpot du score ;
la probabilité de stade d'une relance est celle d'aujourd'hui (HubSpot ne donne pas l'historique des stades),
et le dernier contact commercial n'est connu que sous sa forme actuelle.
"""
import datetime as dt
from . import clients_hubspot
from .score import scorer

REF = dt.datetime(2025, 12, 31, 23, 59, tzinfo=dt.timezone.utc)


def main():
    avant = {c["hubspot_id"]: c for c in clients_hubspot.calculer(REF) if c["dernier_achat"][:4] == "2025"}
    apres = {c["hubspot_id"]: c for c in clients_hubspot.calculer()}
    lignes = []
    for sid, c in avant.items():
        s = scorer(c, REF)
        rachete = apres.get(sid, {}).get("dernier_achat", "")[:4] == "2026"
        lignes.append((s["score_risque"], s["priorite"], rachete))
    print(f"Clients 2025 scorés au 31/12/2025 : {len(lignes)}, dont {sum(r for *_, r in lignes)} ont racheté en 2026\n")
    print(f"{'priorité':<9}{'clients':>8}{'partis':>8}{'taux de départ':>16}")
    for p in ("haute", "moyenne", "basse"):
        g = [r for _, pr, r in lignes if pr == p]
        if g:
            partis = sum(not r for r in g)
            print(f"{p:<9}{len(g):>8}{partis:>8}{partis / len(g):>15.0%}")
    # précision des alertes "haute" et rappel sur les départs
    partis = [l for l in lignes if not l[2]]
    alertes = [l for l in lignes if l[1] == "haute"]
    if alertes and partis:
        print(f"\nAlertes 'haute' qui sont bien partis : {sum(not l[2] for l in alertes)}/{len(alertes)}")
        print(f"Départs repérés en 'haute' ou 'moyenne' : {sum(l[1] != 'basse' for l in partis)}/{len(partis)}")


if __name__ == "__main__":
    main()
