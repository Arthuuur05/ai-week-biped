"""Engagement dans l'appli, par domaine d'entreprise et par challenge (export devs).

Actif = au moins une activité ou un défi déclaré pendant le challenge (le podomètre seul ne compte pas).
Les personnes ne sortent jamais d'ici : seuls des agrégats par domaine sont renvoyés.
"""
import collections, datetime as dt, os
from . import config
from .util import lire, date, domaine

J7 = dt.timedelta(days=7)


def calculer():
    ex = config.EXPORT_DEV
    exclus = config.CHALLENGES_TEST | config.CHALLENGES_INTERNES
    ch = {r["challenge_id"]: r for r in lire(os.path.join(ex, "challenges.csv")) if r["challenge_id"] not in exclus}
    mem = {r["member_id"]: r for r in lire(os.path.join(ex, "membres.csv"))}

    traces = collections.defaultdict(list)
    for r in lire(os.path.join(ex, "activities.csv")):
        if r["challenge_id"] in ch and r["statut_validation"] != "supprimee" and r["date_heure"]:
            traces[(r["member_id"], r["challenge_id"])].append(date(r["date_heure"]))
    for r in lire(os.path.join(ex, "declarations_defis.csv")):
        if r["challenge_id"] in ch and r["date_declaration"] and not r["date_suppression"]:
            traces[(r["member_id"], r["challenge_id"])].append(date(r["date_declaration"]))

    nom2id = {v["nom"]: k for k, v in ch.items()}
    invites, rejoints = collections.Counter(), collections.Counter()
    for r in lire(os.path.join(config.APP_BIPED, "BO_pre_membres_par_challenge.csv")):
        c, d = nom2id.get(r["CHALLENGE"]), domaine(r["EMAIL"])
        if c and d:
            invites[(d, c)] += 1
            rejoints[(d, c)] += r["ÉTAT"] == "A rejoint"

    agg = collections.defaultdict(collections.Counter)
    for r in lire(os.path.join(ex, "memberships.csv")):
        c, m = r["challenge_id"], r["member_id"]
        d = domaine(mem.get(m, {}).get("email"))
        if c not in ch or not d:
            continue
        deb, fin = date(ch[c]["date_debut"]), date(ch[c]["date_fin"])
        q1, q4 = deb + (fin - deb) / 4, fin - (fin - deb) / 4
        a = agg[(d, c)]
        a["inscrits"] += 1
        if r["date_retrait"]:
            a["retires"] += 1
            continue
        ts = traces[(m, c)]
        if ts:
            a["actifs"] += 1
            a["actifs_debut"] += any(t <= q1 for t in ts)
            a["actifs_fin"] += any(t >= q4 for t in ts)
        a["points"] += float(r["points_total"] or 0)
        der = date(mem.get(m, {}).get("derniere_activite_constatee"))
        a["vus_apres"] += bool(der and der > fin + J7)

    lignes = []
    for (d, c), a in agg.items():
        fin = date(ch[c]["date_fin"])
        n = a["inscrits"] - a["retires"]
        termine = fin < config.DATE_REF
        lignes.append(dict(
            domaine=d, challenge_id=c, challenge=ch[c]["nom"], format=ch[c]["format"],
            date_debut=ch[c]["date_debut"][:10], date_fin=ch[c]["date_fin"][:10], termine=termine,
            invites=invites[(d, c)], rejoints=rejoints[(d, c)], inscrits=a["inscrits"], retires=a["retires"],
            actifs=a["actifs"],
            taux_activation=round(a["actifs"] / a["inscrits"], 3),
            tenue_fin_vs_debut=(round(a["actifs_fin"] / a["actifs_debut"], 3) if termine and a["actifs_debut"] else ""),
            part_vus_apres_fin=(round(a["vus_apres"] / n, 3) if n and termine and fin + J7 < config.DATE_REF else ""),
            points_moy=round(a["points"] / n, 1) if n else 0,
        ))
    return lignes
