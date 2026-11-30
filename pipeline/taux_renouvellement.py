"""Taux de renouvellement biped : LE chiffre retenu.

Définition (brief, page 23) : entreprises ayant fait au moins 2 challenges en 12 mois / toutes les entreprises.
Source : ventes signées dans HubSpot (hubspot_deals.csv), la seule source qui couvre plus de 12 mois
(l'appli ne contient des challenges clients que depuis le 14/09/2026).

Règles :
  1. Un challenge = un deal au stade « Fermé gagné » (hs_is_closed_won = true, probabilité 100 %), avec une
     entreprise, une date de signature et un montant payé > 0 €. Un deal gagné à 0 € (participation offerte)
     n'est pas une vente : l'entreprise n'est pas comptée comme cliente sur ce deal.
  2. On retire aussi ce qui n'est pas un challenge vendu à une entreprise : les deals « - CAUSE »
     (associations bénéficiaires) et le team building physique.
  3. Un client = un groupe : les entreprises HubSpot d'un même groupe sont fusionnées (LNA Santé).
  4. Deux deals d'un même client signés à moins de 30 jours d'écart = une seule opération (pas un renouvellement).
  5. Récurrent = 2 opérations à 12 mois d'écart au plus.

Usage : python3 taux_renouvellement.py "<chemin>/HUBSPOT/hubspot_deals.csv" [dossier_sortie]
"""
import csv, sys, os, re, collections, datetime as dt

csv.field_size_limit(sys.maxsize)
src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.abspath(__file__))
deals = list(csv.DictReader(open(src, encoding="utf-8-sig", newline="")))
ent = lambda r: (r["hs_primary_associated_company"] or r["associated_companies_ids"].split(";")[0]).strip()

def non_challenge(r):
    n = r["dealname"].lower()
    if re.search(r"-\s*cause\b", n):
        return "exclu : association bénéficiaire (deal CAUSE), pas une entreprise cliente"
    if not float(r["amount"] or 0):
        return "exclu : gagné à 0 € (participation offerte), pas un client payant"
    if "tb physique" in n:
        return "exclu : team building physique, pas un challenge"
    return ""

lignes, retenus = [], []
for r in deals:
    if r["hs_is_closed_won"] != "true":
        continue
    raison = ("exclu : aucune entreprise rattachée" if not ent(r) else
              "exclu : pas de date de signature" if not r["closedate"] else non_challenge(r))
    lignes.append({"deal_id": r["id"], "nom_du_deal": r["dealname"], "entreprise_id": ent(r),
                   "date_signature": r["closedate"][:10], "montant_eur": r["amount"], "statut_calcul": raison or "retenu"})
    if not raison:
        retenus.append(r)

# Règle 3 : fusion des entreprises d'un même groupe (toutes les entreprises dont un deal mentionne LNA)
lna = {ent(r) for r in retenus if "lna" in r["dealname"].lower()}
client = lambda r: "GROUPE LNA SANTÉ" if ent(r) in lna else ent(r)

par = collections.defaultdict(list)
for r in retenus:
    par[client(r)].append(r)

clients = []
for c, ds in par.items():
    ds.sort(key=lambda r: r["closedate"])
    ops = []  # règle 4 : regroupe les deals à moins de 30 jours d'écart
    for r in ds:
        d = dt.date.fromisoformat(r["closedate"][:10])
        if ops and (d - ops[-1][-1]).days < 30:
            ops[-1].append(d)
        else:
            ops.append([d])
    debuts = [o[0] for o in ops]
    rec = any((b - a).days <= 365 for a, b in zip(debuts, debuts[1:]))
    clients.append({"client": c, "nom (d'après le dernier deal)": ds[-1]["dealname"], "nb_deals_gagnes_payants": len(ds),
                    "montant_total_paye_eur": sum(float(r["amount"] or 0) for r in ds),
                    "nb_operations": len(ops), "dates_operations": " | ".join(x.isoformat() for x in debuts),
                    "au_moins_2_challenges_en_12_mois": "oui" if rec else "non"})
clients.sort(key=lambda l: (l["au_moins_2_challenges_en_12_mois"] != "oui", l["dates_operations"]))
n = sum(c["au_moins_2_challenges_en_12_mois"] == "oui" for c in clients)
gagnes = sum(1 for r in deals if r["hs_is_closed_won"] == "true")

etapes = [
    f"1. Deals dans HubSpot : {len(deals)} ; signés : {gagnes}",
    f"2. Retenus comme challenges vendus à un client : {len(retenus)} (exclus : {gagnes - len(retenus)}, détail dans 1_deals_signes.csv)",
    f"3. Clients après fusion des groupes : {len(clients)} (période : {min(r['closedate'][:10] for r in retenus)} au {max(r['closedate'][:10] for r in retenus)})",
    f"4. Clients avec au moins 2 challenges à 12 mois d'écart au plus : {n}",
    f"5. TAUX DE RENOUVELLEMENT = {n} / {len(clients)} = {100 * n / len(clients):.0f} %",
    "   Chiffre annoncé par biped (FAQ de agence-biped.com) : plus de 50 %",
]

def ecrire(nom, rows):
    with open(os.path.join(out, nom), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), delimiter=";"); w.writeheader(); w.writerows(rows)

ecrire("1_deals_signes.csv", sorted(lignes, key=lambda l: (l["statut_calcul"] != "retenu", l["date_signature"])))
ecrire("2_clients.csv", clients)
open(os.path.join(out, "3_resultat.txt"), "w", encoding="utf-8").write("\n".join(etapes) + "\n")
print("\n".join(etapes))
