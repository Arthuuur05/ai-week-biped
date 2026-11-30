"""Chemins et paramètres. Les données restent hors du dépôt.

BIPED_DATA_DIR : dossier qui contient EXPORT DEV/, APP BIPED/ et HUBSPOT/ (ex. ~/Desktop/ai week)
BIPED_OUT_DIR  : dossier de sortie (pseudonymisé), hors dépôt
BIPED_SALT     : sel secret pour les identifiants pseudonymes (à garder hors du dépôt)
"""
import os, datetime as dt

DATA = os.path.expanduser(os.environ.get("BIPED_DATA_DIR", "~/Desktop/ai week"))
OUT = os.path.expanduser(os.environ.get("BIPED_OUT_DIR", os.path.join(DATA, "SORTIES_PSEUDO")))
SALT = os.environ.get("BIPED_SALT", "")

EXPORT_DEV = os.path.join(DATA, "EXPORT DEV")
APP_BIPED = os.path.join(DATA, "APP BIPED")
HUBSPOT = os.path.join(DATA, "HUBSPOT")

# Date de l'extraction de la base (manifeste.json) : sert de "maintenant" pour les calculs
DATE_REF = dt.datetime(2026, 11, 26, 10, 32, 15, tzinfo=dt.timezone.utc)

# Challenges exclus : tests et challenges internes biped
CHALLENGES_TEST = {"3", "5", "7", "8", "9", "10", "11", "13", "15", "24"}
CHALLENGES_INTERNES = {"1", "2", "4", "6"}

# Domaines e-mail personnels ou biped : ne permettent pas d'identifier une entreprise cliente
DOMAINES_NON_PRO = set("""gmail.com hotmail.com hotmail.fr yahoo.fr yahoo.com outlook.fr outlook.com orange.fr
free.fr sfr.fr laposte.net icloud.com live.fr wanadoo.fr me.com neuf.fr bbox.fr msn.com gmx.fr aol.com
protonmail.com live.com numericable.fr club-internet.fr hotmail.be skynet.be proton.me
agence-biped.com biped.app biped.fr""".split())
