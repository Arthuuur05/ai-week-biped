"""Historique commercial par entreprise cliente (HubSpot) : deals gagnés, relances, contacts commerciaux."""
import collections, os
from . import config
from .util import lire, lire_parts, date, domaine


def _societe(r):
    return (r.get("hs_primary_associated_company") or r.get("associated_companies_ids", "").replace(",", ";").split(";")[0]).strip()


def _a_la_date(r, ref):
    """Etat approximatif d'un deal à la date ref : s'il a été fermé après ref, il était encore ouvert."""
    r = dict(r)
    fermeture = date(r["closedate"])
    if fermeture and fermeture > ref:
        r.update(hs_is_closed="false", hs_is_closed_won="false", hs_is_closed_lost="false")
    contact = date(r.get("notes_last_contacted"))
    if contact and contact > ref:
        r["notes_last_contacted"] = ""
    return r


def calculer(ref=None):
    """ref : date de coupure pour le backtest (on ne garde que ce qui était connu à cette date)."""
    hs = config.HUBSPOT
    deals = list(lire(os.path.join(hs, "hubspot_deals.csv")))
    societes = {r["id"]: r for r in lire_parts(os.path.join(hs, "hubspot_companies_part*.csv"))}

    # domaines e-mail par société : domaine HubSpot + domaines des contacts rattachés
    domaines = collections.defaultdict(set)
    for sid, s in societes.items():
        d = domaine("x@" + (s.get("domain") or "").replace("www.", ""))
        if d:
            domaines[sid].add(d)
    for c in lire_parts(os.path.join(hs, "hubspot_contacts_part*.csv")):
        sid = (c.get("associatedcompanyid") or "").strip()
        d = domaine(c.get("email"))
        if sid and d:
            domaines[sid].add(d)

    if ref is not None:
        deals = [_a_la_date(r, ref) for r in deals if date(r["createdate"]) and date(r["createdate"]) <= ref]
    par_soc = collections.defaultdict(list)
    for r in deals:
        if _societe(r):
            par_soc[_societe(r)].append(r)

    clients = []
    for sid, ds in par_soc.items():
        gagnes = sorted((r for r in ds if r["hs_is_closed_won"] == "true" and r["closedate"]), key=lambda r: r["closedate"])
        if not gagnes:
            continue  # pas encore client
        dernier = gagnes[-1]
        d_dernier = date(dernier["closedate"])
        suivants = [r for r in ds if date(r["createdate"]) and date(r["createdate"]) > d_dernier and r["hs_is_closed_won"] != "true"]
        ouverts = [r for r in suivants if r["hs_is_closed"] != "true"]
        relance = max(ouverts, key=lambda r: float(r["hs_deal_stage_probability"] or 0), default=None)
        s = societes.get(sid, {})
        derniers_contacts = [date(x) for x in [s.get("notes_last_contacted"), s.get("hs_last_sales_activity_timestamp")]
                             + [r.get("notes_last_contacted") for r in ds] if x]
        annees = {r["closedate"][:4] for r in gagnes}
        clients.append(dict(
            hubspot_id=sid,
            nom=s.get("name") or dernier["dealname"].split(" - ")[0].strip(),
            domaines="|".join(sorted(domaines.get(sid, ()))),
            secteur=s.get("industry", ""),
            effectif=s.get("numberofemployees", ""),
            nb_deals_gagnes=len(gagnes),
            annees_achat="|".join(sorted(annees)),
            premier_achat=gagnes[0]["closedate"][:10],
            dernier_achat=dernier["closedate"][:10],
            montant_dernier=float(dernier["amount"] or 0),
            montant_total=sum(float(r["amount"] or 0) for r in gagnes),
            relance_ouverte=bool(relance),
            relance_proba=float(relance["hs_deal_stage_probability"] or 0) if relance else "",
            relance_creee_le=relance["createdate"][:10] if relance else "",
            relances_perdues=sum(r["hs_is_closed_lost"] == "true" for r in suivants),
            dernier_contact_commercial=max(derniers_contacts).date().isoformat() if derniers_contacts else "",
        ))
    return clients
