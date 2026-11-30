import csv, hashlib, os, sys, glob, datetime as dt
from . import config

csv.field_size_limit(sys.maxsize)


def lire(chemin, encoding="utf-8-sig"):
    with open(chemin, encoding=encoding, newline="") as f:
        yield from csv.DictReader(f)


def lire_parts(motif):
    """Lit tous les fichiers d'un export découpé en parties (ex. hubspot_companies_part*.csv)."""
    for p in sorted(glob.glob(motif)):
        yield from lire(p)


def date(s):
    if not s:
        return None
    s = s.strip().replace("Z", "+00:00")
    if s.endswith("+00"):
        s += ":00"
    try:
        d = dt.datetime.fromisoformat(s)
    except ValueError:
        d = dt.datetime.fromisoformat(s[:10])
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)


def pseudo(prefixe, valeur):
    """Identifiant pseudonyme stable : impossible à inverser sans le sel."""
    if not config.SALT:
        raise SystemExit("Définis BIPED_SALT (sel secret) avant de lancer le pipeline.")
    h = hashlib.sha256(f"{config.SALT}|{prefixe}|{valeur}".encode()).hexdigest()[:8]
    return f"{prefixe}-{h}"


def domaine(email):
    d = (email or "").split("@")[-1].lower().strip()
    return "" if not d or d in config.DOMAINES_NON_PRO else d


def ecrire(nom, lignes, champs=None):
    os.makedirs(config.OUT, exist_ok=True)
    chemin = os.path.join(config.OUT, nom)
    lignes = list(lignes)
    champs = champs or (list(lignes[0]) if lignes else [])
    with open(chemin, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=champs)
        w.writeheader()
        w.writerows(lignes)
    print(f"{len(lignes):>6} lignes -> {chemin}")
    return chemin
