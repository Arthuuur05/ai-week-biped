"""Construit les tables pseudonymisées et le score de risque.

    BIPED_DATA_DIR="~/Desktop/ai week" BIPED_SALT="..." python3 -m pipeline.build

Sorties (dans BIPED_OUT_DIR, hors dépôt) :
  clients.csv           un client = une entreprise ayant au moins un deal gagné, identifiant pseudonyme, sans nom
  engagement_app.csv    agrégats appli par client et par challenge, sans personne
  scores.csv            score de risque, priorité et raisons, par client
  mapping_prive.csv     correspondance pseudonyme -> nom réel. Reste chez biped, jamais publié
"""
import collections
from . import config
from .util import pseudo, ecrire
from . import engagement_app, clients_hubspot
from .score import scorer


def main():
    app = engagement_app.calculer()
    clients = clients_hubspot.calculer()

    par_domaine = collections.defaultdict(list)
    for l in app:
        par_domaine[l["domaine"]].append(l)

    sorties_clients, sorties_app, scores, mapping = [], [], [], []
    for c in clients:
        cid = pseudo("CLI", c["hubspot_id"])
        lignes_app = [l for d in c["domaines"].split("|") if d for l in par_domaine.get(d, [])]
        termines = [l for l in lignes_app if l["termine"] and l["part_vus_apres_fin"] != ""]
        dernier = max(termines, key=lambda l: l["date_fin"], default=None)
        row = {k: v for k, v in c.items() if k not in ("hubspot_id", "nom", "domaines")}
        row = dict(client_id=cid, **row,
                   app_nb_challenges=len({l["challenge_id"] for l in lignes_app}),
                   app_taux_activation=dernier["taux_activation"] if dernier else "",
                   app_part_vus_apres_fin=dernier["part_vus_apres_fin"] if dernier else "")
        sorties_clients.append(row)
        scores.append(dict(client_id=cid, **scorer(row, config.DATE_REF)))
        mapping.append(dict(client_id=cid, hubspot_id=c["hubspot_id"], nom=c["nom"], domaines=c["domaines"]))
        for l in lignes_app:
            sorties_app.append(dict(client_id=cid, **{k: v for k, v in l.items() if k != "domaine"}))

    ecrire("clients.csv", sorties_clients)
    ecrire("engagement_app.csv", sorties_app)
    ecrire("scores.csv", sorted(scores, key=lambda s: -s["score_risque"]))
    ecrire("mapping_prive.csv", mapping)
    n = collections.Counter(s["priorite"] for s in scores)
    print(f"Clients : {len(scores)} | priorité haute {n['haute']}, moyenne {n['moyenne']}, basse {n['basse']}")
    print(f"Clients reliés à l'appli : {sum(1 for c in sorties_clients if c['app_nb_challenges'])}")


if __name__ == "__main__":
    main()
