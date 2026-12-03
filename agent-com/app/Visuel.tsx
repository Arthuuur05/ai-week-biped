"use client";
// Visuel 1080×1350 (format fil d'actu) aux couleurs de biped, téléchargeable en PNG.
// Plusieurs formats (gros chiffre, duel, podium) et thèmes ; « Autre style » les fait tourner.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Visuel as V } from "@/lib/visuels";

const ACCENTS = { vert: "#4ade80", violet: "#a89cf7", jaune: "#fbbf24", rose: "#f472b6", bleu: "#60a5fa" };
const ACCENTS_CLAIR: Record<string, string> = { vert: "#16823a", violet: "#6650d8", jaune: "#b45309", rose: "#be185d", bleu: "#1d4ed8" };
const POLICE = "'Helvetica Neue', Helvetica, Arial, sans-serif";

type Theme = { id: string; nom: string; fond: string; halo: string; halo2Opacite: number; texte: string; doux: string; carte: string; trait: string; sombre: boolean; accent?: string };
const THEMES: Theme[] = [
  { id: "nuit", nom: "Nuit", fond: "#050816", halo: "#6650d8", halo2Opacite: 0.22, texte: "#ffffff", doux: "#cbd5e1", carte: "rgba(255,255,255,.06)", trait: "rgba(255,255,255,.14)", sombre: true },
  { id: "violet", nom: "Violet", fond: "#2a1385", halo: "#7c6af0", halo2Opacite: 0.12, texte: "#ffffff", doux: "#ddd6fe", carte: "rgba(255,255,255,.1)", trait: "rgba(255,255,255,.18)", sombre: true, accent: "#4ade80" },
  { id: "energie", nom: "Énergie", fond: "#04130b", halo: "#22a447", halo2Opacite: 0.3, texte: "#ffffff", doux: "#bbf7d0", carte: "rgba(255,255,255,.07)", trait: "rgba(255,255,255,.14)", sombre: true, accent: "#4ade80" },
  { id: "clair", nom: "Clair", fond: "#f4f2ff", halo: "#a89cf7", halo2Opacite: 0.35, texte: "#0b0e24", doux: "#475569", carte: "rgba(15,23,42,.06)", trait: "rgba(15,23,42,.14)", sombre: false, accent: "#6650d8" },
  { id: "corail", nom: "Corail", fond: "#2b0a14", halo: "#f472b6", halo2Opacite: 0.2, texte: "#ffffff", doux: "#fbcfe8", carte: "rgba(255,255,255,.08)", trait: "rgba(255,255,255,.16)", sombre: true },
];

function couper(t: string, max: number, nb: number): string[] {
  const mots = t.split(/\s+/);
  const lignes: string[] = [];
  let l = "";
  for (const m of mots) {
    if ((l + " " + m).trim().length > max && l) { lignes.push(l); l = m; } else l = (l + " " + m).trim();
  }
  if (l) lignes.push(l);
  if (lignes.length > nb) { lignes.length = nb; lignes[nb - 1] = lignes[nb - 1].replace(/.{0,2}$/, "…"); }
  return lignes;
}
const fr = (v: number) => v.toLocaleString("fr-FR");
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const LOGO = [
  "M43.8533 26.8949C41.1883 26.8949 38.8415 25.7812 37.4493 23.6333L36.8527 26.4574H31.5625L36.6141 0.284799H41.5861L39.9552 8.87641C41.3872 7.00694 43.6146 6.17165 45.8023 6.17165C50.7743 6.17165 54.1155 10.1492 54.1155 15.1212C54.1155 21.4059 50.0981 26.8949 43.8533 26.8949ZM43.3362 21.9229C46.4785 21.9229 48.7457 19.3375 48.7457 15.8372C48.7457 13.0131 46.7569 11.1039 44.1715 11.1039C40.8303 11.1039 38.8017 14.0473 38.8017 17.2294C38.8017 19.8148 40.5121 21.9229 43.3362 21.9229Z",
  "M55.4126 26.4574L59.2311 6.56941H64.561L60.7028 26.4574H55.4126Z",
  "M63.699 32.1852L68.671 6.56941H73.643L73.2055 8.87641C74.6374 7.00694 76.8649 6.17165 79.0525 6.17165C84.0245 6.17165 87.3657 10.1492 87.3657 15.1212C87.3657 21.4059 83.3484 26.8949 77.1035 26.8949C74.4385 26.8949 72.052 25.8608 70.6996 23.6333L68.9892 32.1852H63.699ZM76.5467 21.9229C79.7287 21.9229 81.9562 19.3375 81.9562 15.8372C81.9562 13.0131 79.9674 11.1039 77.382 11.1039C74.0408 11.1039 72.0122 14.0473 72.0122 17.2294C72.0122 19.8148 73.7226 21.9229 76.5467 21.9229Z",
  "M100.079 26.8949C94.0326 26.8949 90.0947 23.1958 90.0947 17.5078C90.0947 11.3823 94.4701 6.17165 100.794 6.17165C106.681 6.17165 110.142 10.1095 110.142 15.5986C110.142 16.5532 110.022 17.6271 109.863 18.3431H95.4247C95.4247 18.4227 95.3849 18.542 95.3849 18.7011C95.3849 21.0081 97.4931 22.4798 100.596 22.4798C102.147 22.4798 103.857 22.0423 105.051 21.0479L107.477 24.5084C105.568 25.9801 103.34 26.8949 100.079 26.8949ZM95.6236 14.803H105.09C105.09 14.803 105.13 14.6439 105.13 14.4451C105.13 12.0187 103.062 10.6266 100.914 10.6266C98.8057 10.6266 96.4589 11.9789 95.6236 14.803Z",
  "M120.929 26.8949C116.116 26.8949 112.974 22.8776 112.974 17.9056C112.974 11.621 116.951 6.17165 123.037 6.17165C125.662 6.17165 128.009 7.20582 129.282 9.3935L131.112 0.284799H136.402L131.31 26.4574H126.338L126.776 24.1504C125.344 26.1392 123.117 26.8949 120.929 26.8949ZM122.679 21.9229C125.941 21.9229 127.929 18.9795 127.929 15.7974C127.929 13.212 126.378 11.1039 123.673 11.1039C120.531 11.1039 118.343 13.6893 118.343 17.1896C118.343 20.0137 120.213 21.9229 122.679 21.9229Z",
  "M59.6723 4.76456L60.5324 0.284861H65.8624L64.9625 4.76456H59.6723Z",
];
const PICTO = [
  "M10.0355 10.2889L0 21.0302V28.6621L11.1506 17.0729L15.8896 19.3342L11.1506 24.1395L15.8896 26.4008L20.9006 20.8115C22.5753 18.9437 21.9849 15.9908 19.7208 14.9105L10.0355 10.2889Z",
  "M8.21064 0.75751L1.4707 7.50816L5.63528 9.7328L8.4776 6.66697C8.93207 6.17678 9.6556 6.04552 10.2533 6.34484L17.1935 9.82045C17.7558 10.1021 18.434 10.0039 18.8934 9.57445L26.4582 2.50272L21.7383 0.27808L18.3275 3.46655C17.8734 3.89113 17.2047 3.99234 16.6452 3.72119L9.93021 0.466838C9.35364 0.187409 8.66333 0.304098 8.21064 0.75751Z",
];

type Mode = "chiffre" | "duel" | "podium";

// Personnalisation gardée dans le navigateur, visuel par visuel.
type Perso = { mode?: Mode; theme?: string; accent?: keyof typeof ACCENTS; surtitre?: string; titre?: string; chiffre?: string; unite?: string; slogan?: string; logo?: string };
const lirePerso = (cle: string): Perso => { try { return JSON.parse(localStorage.getItem(`visuel-${cle}`) ?? "{}"); } catch { return {}; } };
const ecrirePerso = (cle: string, p: Perso) => { try { localStorage.setItem(`visuel-${cle}`, JSON.stringify(p)); } catch {} };

export default function Visuel({ v: base, jour, challenge, nomFichier }: { v: V; jour: string; challenge: string; nomFichier: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [occupe, setOccupe] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const [perso, setPersoBrut] = useState<Perso>({});
  useEffect(() => { setPersoBrut(lirePerso(nomFichier)); }, [nomFichier]);
  const setPerso = (p: Perso) => { setPersoBrut(p); ecrirePerso(nomFichier, p); };
  const maj = (champs: Perso) => setPerso({ ...perso, ...champs });

  const v: V = { ...base, ...(perso.surtitre ? { surtitre: perso.surtitre } : {}), ...(perso.titre ? { titre: perso.titre } : {}), ...(perso.chiffre ? { chiffre: perso.chiffre } : {}), ...(perso.unite ? { unite: perso.unite } : {}), ...(perso.accent ? { accent: perso.accent } : {}) };
  const modes: Mode[] = useMemo(() => [...(base.duel ? ["duel" as Mode] : []), ...(base.podium ? ["podium" as Mode] : []), "chiffre"], [base]);
  const styles = useMemo(() => modes.flatMap((m) => THEMES.slice(0, 3).map((t) => ({ mode: m, theme: t }))), [modes]);
  const [i, setI] = useState(() => (hash(nomFichier) % 3));
  const auto = styles[i % styles.length];
  const mode = perso.mode && modes.includes(perso.mode) ? perso.mode : auto.mode;
  const theme = THEMES.find((t) => t.id === perso.theme) ?? auto.theme;
  const accent = theme.sombre ? (theme.accent && v.accent === "violet" && !perso.accent ? theme.accent : ACCENTS[v.accent]) : ACCENTS_CLAIR[v.accent];
  const slogan = perso.slogan ?? "Bougez, marquez, gagnez";
  const idg = `g${hash(nomFichier + i)}`;

  function chargerLogo(fichier?: File) {
    if (!fichier) return;
    if (fichier.size > 600_000) return;
    const r = new FileReader();
    r.onload = () => maj({ logo: String(r.result) });
    r.readAsDataURL(fichier);
  }

  async function telecharger() {
    if (!ref.current) return;
    setOccupe(true);
    try {
      const xml = new XMLSerializer().serializeToString(ref.current);
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1080; canvas.height = 1350;
      canvas.getContext("2d")!.drawImage(img, 0, 0, 1080, 1350);
      const blob: Blob = await new Promise((ok) => canvas.toBlob((b) => ok(b!), "image/png"));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${nomFichier}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } finally {
      setOccupe(false);
    }
  }

  const titre = couper(v.titre, mode === "chiffre" ? 16 : 20, mode === "chiffre" ? 2 : 1);
  const tailleTitre = titre.some((l) => l.length > 12) ? 92 : 112;

  return (
    <div className="visuel">
      <svg ref={ref} viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={`${v.surtitre} : ${v.titre}, ${v.chiffre} ${v.unite}`}>
        <defs>
          <radialGradient id={`${idg}h`} cx="85%" cy="10%" r="75%">
            <stop offset="0" stopColor={theme.halo} stopOpacity=".75" />
            <stop offset=".55" stopColor={theme.halo} stopOpacity=".15" />
            <stop offset="1" stopColor={theme.fond} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${idg}b`} cx="0%" cy="100%" r="60%">
            <stop offset="0" stopColor={accent} stopOpacity={theme.halo2Opacite} />
            <stop offset="1" stopColor={theme.fond} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${idg}p`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={accent} />
            <stop offset="1" stopColor={accent} stopOpacity=".25" />
          </linearGradient>
        </defs>
        <rect width="1080" height="1350" fill={theme.fond} />
        <rect width="1080" height="1350" fill={`url(#${idg}h)`} />
        <rect width="1080" height="1350" fill={`url(#${idg}b)`} />
        <g transform="translate(640 40) scale(17)" fill={theme.texte} opacity=".05">{PICTO.map((d, k) => <path key={k} d={d} />)}</g>

        <g transform="translate(80 90) scale(1.9)" fill={theme.texte}>{[...PICTO, ...LOGO].map((d, k) => <path key={k} d={d} />)}</g>
        {perso.logo && <>
          <text x="372" y="140" fill={theme.doux} fontFamily={POLICE} fontSize="40" fontWeight="300">×</text>
          <image href={perso.logo} x="410" y="82" width="250" height="76" preserveAspectRatio="xMinYMid meet" />
        </>}
        <rect x="700" y="86" width="300" height="64" rx="32" fill="none" stroke={theme.trait} strokeWidth="2" />
        <text x="850" y="128" textAnchor="middle" fill={theme.texte} fontFamily={POLICE} fontSize="26" fontWeight="700" letterSpacing="2">{jour.toUpperCase()}</text>

        <rect x="80" y="262" width="12" height="54" rx="6" fill={accent} />
        <text x="112" y="304" fill={accent} fontFamily={POLICE} fontSize="40" fontWeight="800" letterSpacing="5">{v.surtitre.toUpperCase()}</text>

        {titre.map((l, k) => (
          <text key={k} x="80" y={360 + (k + 1) * tailleTitre} fill={theme.texte} fontFamily={POLICE} fontSize={tailleTitre} fontWeight="900" letterSpacing="-2">{l}</text>
        ))}

        {mode === "chiffre" && <ModeChiffre v={v} y0={360 + titre.length * tailleTitre} accent={accent} theme={theme} />}
        {mode === "duel" && v.duel && <ModeDuel d={v.duel} y0={360 + titre.length * tailleTitre} accent={accent} theme={theme} />}
        {mode === "podium" && v.podium && <ModePodium p={v.podium} unite={v.unite.split(" ")[0]} y0={360 + titre.length * tailleTitre} accent={accent} theme={theme} idg={idg} />}

        <line x1="80" y1="1250" x2="1000" y2="1250" stroke={theme.trait} strokeWidth="2" />
        <text x="80" y="1296" fill={theme.doux} fontFamily={POLICE} fontSize="28" fontWeight="600">{couper(challenge, 40, 1)[0]}</text>
        <text x="1000" y="1296" textAnchor="end" fill={theme.texte} fontFamily={POLICE} fontSize="28" fontWeight="800">{couper(slogan, 32, 1)[0] ?? ""}</text>
      </svg>
      <div className="visuel-actions">
        <button className="bouton secondaire" onClick={telecharger} disabled={occupe}>{occupe ? "Préparation…" : "⬇ Télécharger"}</button>
        <button className="bouton fantome" onClick={() => { setI((x) => x + 1); if (perso.mode || perso.theme) setPerso({ ...perso, mode: undefined, theme: undefined }); }} title="Changer de format ou de couleurs">↻ Autre style</button>
        <button className={`bouton fantome ${ouvert ? "actif" : ""}`} onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}>🎨 Personnaliser</button>
      </div>
      {ouvert && (
        <div className="perso">
          {modes.length > 1 && (
            <div className="perso-ligne"><span>Format</span>
              <div className="pastilles">{modes.map((m) => <button key={m} className={mode === m ? "actif" : ""} onClick={() => maj({ mode: m })}>{{ chiffre: "Gros chiffre", duel: "Duel", podium: "Podium" }[m]}</button>)}</div>
            </div>
          )}
          <div className="perso-ligne"><span>Fond</span>
            <div className="pastilles">{THEMES.map((t) => <button key={t.id} className={theme.id === t.id ? "actif" : ""} onClick={() => maj({ theme: t.id })}><i style={{ background: t.fond, borderColor: t.halo }} />{t.nom}</button>)}</div>
          </div>
          <div className="perso-ligne"><span>Couleur</span>
            <div className="pastilles">{(Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]).map((a) => <button key={a} className={v.accent === a ? "actif" : ""} onClick={() => maj({ accent: a })} aria-label={a}><i style={{ background: ACCENTS[a] }} />{a}</button>)}</div>
          </div>
          <div className="perso-champs">
            <label>Surtitre<input value={perso.surtitre ?? base.surtitre} onChange={(e) => maj({ surtitre: e.target.value })} /></label>
            <label>Titre<input value={perso.titre ?? base.titre} onChange={(e) => maj({ titre: e.target.value })} /></label>
            <label>Grand chiffre<input value={perso.chiffre ?? base.chiffre} onChange={(e) => maj({ chiffre: e.target.value })} /></label>
            <label>Légende<input value={perso.unite ?? base.unite} onChange={(e) => maj({ unite: e.target.value })} /></label>
            <label>Phrase du bas<input value={slogan} maxLength={32} onChange={(e) => maj({ slogan: e.target.value })} /></label>
            <label>Logo de l&apos;entreprise<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => chargerLogo(e.target.files?.[0])} /></label>
          </div>
          <div className="perso-bas">
            {perso.logo && <button className="bouton fantome" onClick={() => maj({ logo: undefined })}>Retirer le logo</button>}
            <button className="bouton fantome" onClick={() => setPerso({})}>Revenir au visuel d&apos;origine</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ModeChiffre({ v, y0, accent, theme }: { v: V; y0: number; accent: string; theme: Theme }) {
  const tailleChiffre = v.chiffre.length > 7 ? 180 : v.chiffre.length > 5 ? 220 : 260;
  const yChiffre = y0 + Math.round(tailleChiffre * 0.82) + 34;
  const nb = Math.min(3, v.lignes.length);
  const yLignes = Math.max(yChiffre + 120, 1210 - nb * 92);
  return (
    <g>
      <text x="72" y={yChiffre} fill={accent} fontFamily={POLICE} fontSize={tailleChiffre} fontWeight="900" letterSpacing="-6">{v.chiffre}</text>
      <text x="84" y={yChiffre + 66} fill={theme.doux} fontFamily={POLICE} fontSize="38" fontWeight="600">{v.unite}</text>
      {v.lignes.slice(0, 3).map((l, k) => {
        const y = yLignes + k * 92;
        return (
          <g key={k}>
            <rect x="80" y={y} width="920" height="76" rx="22" fill={theme.carte} stroke={theme.trait} />
            <circle cx="124" cy={y + 38} r="24" fill={k === 0 ? accent : theme.trait} />
            <text x="124" y={y + 48} textAnchor="middle" fill={k === 0 ? "#050816" : theme.texte} fontFamily={POLICE} fontSize="28" fontWeight="900">{l.rang}</text>
            <text x="168" y={y + 49} fill={theme.texte} fontFamily={POLICE} fontSize="32" fontWeight="700">{couper(l.nom, 34, 1)[0]}</text>
            <text x="976" y={y + 49} textAnchor="end" fill={theme.texte} fontFamily={POLICE} fontSize="32" fontWeight="800">{l.valeur}</text>
          </g>
        );
      })}
    </g>
  );
}

function ModeDuel({ d, y0, accent, theme }: { d: NonNullable<V["duel"]>; y0: number; accent: string; theme: Theme }) {
  const max = Math.max(d.a.valeur, d.b.valeur, 1);
  const y = Math.max(y0 + 80, 560);
  const hMax = 1190 - (y + 300);
  const col = (x: number, c: { nom: string; valeur: number }, gagnant: boolean) => {
    const h = Math.max(24, Math.round((c.valeur / max) * hMax));
    const t = fr(c.valeur);
    return (
      <g>
        <text x={x} y={y + 40} textAnchor="middle" fill={theme.doux} fontFamily={POLICE} fontSize="40" fontWeight="800">{couper(c.nom, 14, 1)[0]}</text>
        <text x={x} y={y + 150} textAnchor="middle" fill={gagnant ? accent : theme.texte} fontFamily={POLICE} fontSize={t.length > 6 ? 80 : t.length > 4 ? 96 : 110} fontWeight="900" letterSpacing="-3">{t}</text>
        <rect x={x - 150} y={1190 - h} width="300" height={h} rx="26" fill={gagnant ? accent : theme.carte} stroke={theme.trait} />
      </g>
    );
  };
  return (
    <g>
      {col(250, d.a, d.a.valeur >= d.b.valeur)}
      {col(830, d.b, d.b.valeur > d.a.valeur)}
      <circle cx="540" cy={y + 108} r="58" fill={theme.fond} stroke={accent} strokeWidth="5" />
      <text x="540" y={y + 126} textAnchor="middle" fill={accent} fontFamily={POLICE} fontSize="46" fontWeight="900" fontStyle="italic">VS</text>
      <text x="540" y={y + 232} textAnchor="middle" fill={theme.texte} fontFamily={POLICE} fontSize="30" fontWeight="800">{fr(Math.abs(d.a.valeur - d.b.valeur))} {d.unite} d&apos;écart</text>
    </g>
  );
}

function ModePodium({ p, unite, y0, accent, theme, idg }: { p: NonNullable<V["podium"]>; unite: string; y0: number; accent: string; theme: Theme; idg: string }) {
  const base = 1200;
  const places = [
    { r: 2, x: 220, h: 300, c: p[1] },
    { r: 1, x: 540, h: 420, c: p[0] },
    { r: 3, x: 860, h: 220, c: p[2] },
  ].filter((m) => m.c);
  const top = Math.max(y0 + 60, 520);
  const echelle = Math.min(1, (base - top - 190) / 420);
  return (
    <g>
      {places.map((m) => {
        const h = Math.round(m.h * echelle);
        const yb = base - h;
        return (
          <g key={m.r}>
            <text x={m.x} y={yb - 92} textAnchor="middle" fill={theme.texte} fontFamily={POLICE} fontSize={m.r === 1 ? 50 : 40} fontWeight="900">{couper(m.c!.nom, 12, 1)[0]}</text>
            <text x={m.x} y={yb - 40} textAnchor="middle" fill={m.r === 1 ? accent : theme.doux} fontFamily={POLICE} fontSize={m.r === 1 ? 40 : 32} fontWeight="800">{fr(m.c!.valeur)} {unite}</text>
            <rect x={m.x - 140} y={yb} width="280" height={h} rx="20" fill={m.r === 1 ? `url(#${idg}p)` : theme.carte} stroke={theme.trait} />
            <text x={m.x} y={yb + 110} textAnchor="middle" fill={m.r === 1 ? "#050816" : theme.texte} fontFamily={POLICE} fontSize="110" fontWeight="900">{m.r}</text>
          </g>
        );
      })}
    </g>
  );
}
