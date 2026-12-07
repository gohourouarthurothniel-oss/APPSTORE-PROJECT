/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/admin.js
   PAGE    : admin.html   (Tableau de bord — F-10 → F-12 + stocks)
   TODO BACK-END PHP : les KPI et graphiques seront calculés par
   api/dashboard.php (SUM, COUNT, GROUP BY date/statut).
   ============================================================= */

"use strict";

/* ---------- Indicateurs ---------- */

function peindreKPI() {
  const produits = listeProduits();
  const commandes = commandesStockees();

  $("#kpi-produits").textContent = produits.length;
  $("#kpi-attente").textContent = commandes.filter(
    (c) => codeStatut(c.statut) === "en_attente"
  ).length;
  $("#kpi-cours").textContent = commandes.filter(
    (c) => codeStatut(c.statut) === "en_cours"
  ).length;

  const ca = commandes
    .filter((c) => codeStatut(c.statut) === "livree")
    .reduce((total, c) => total + (c.prixTotal || 0), 0);
  $("#kpi-ca").textContent = formatFCFA(ca);
}

/* ---------- Alerte stock (seuil = 5 unités) ---------- */

function peindreAlerteStock() {
  const seuil = 5;
  const faibles = listeProduits().filter((p) => p.stock <= seuil);

  if (faibles.length === 0) {
    $("#alerte-stock-texte").innerHTML =
      "Aucun produit sous le seuil d'alerte. Le stock est en bonne santé.";
    return;
  }

  $("#alerte-stock-texte").innerHTML =
    `<strong>Alerte de stock :</strong> ${faibles.length} produit(s) sous le seuil de ` +
    `${seuil} unités — ${faibles
      .slice(0, 4)
      .map((p) => `${echapperHTML(p.nom)} (${p.stock})`)
      .join(", ")}${faibles.length > 4 ? "…" : ""}.` +
    ` <a href="admin-produits.html" style="color:inherit;font-weight:700;">Réapprovisionner</a>`;
}

/* ---------- Dernières commandes ---------- */

function peindreDernieres() {
  const commandes = [...commandesStockees()]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  $("tbody#dernieres-commandes").innerHTML = commandes
    .map(
      (commande) => `
    <tr>
      <td><strong class="num">${echapperHTML(commande.reference)}</strong></td>
      <td>${dateLongue(commande.date)}</td>
      <td>${echapperHTML(commande.client.nomComplet)}</td>
      <td class="num">${formatFCFA(commande.prixTotal)}</td>
      <td>${chipStatutHTML(commande.statut)}</td>
    </tr>`
    )
    .join("");

  etiqueterTableaux();
}

/* ---------- Graphiques SVG légers ---------- */

const COULEURS_STATUT = {
  en_attente: "var(--clr-warning)",
  en_cours: "var(--clr-primary)",
  livree: "var(--clr-success)",
  annulee: "var(--clr-danger)",
};

function peindreGraphiqueStatuts() {
  const conteneur = $("#chart-statuts");
  if (!conteneur) return;

  const commandes = commandesStockees();
  const donnees = [
    { code: "en_attente", label: "En attente" },
    { code: "en_cours", label: "En cours" },
    { code: "livree", label: "Livrée" },
    { code: "annulee", label: "Annulée" },
  ].map((statut) => ({
    ...statut,
    valeur: commandes.filter((c) => codeStatut(c.statut) === statut.code).length,
  }));

  const total = donnees.reduce((somme, d) => somme + d.valeur, 0);
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  const largeurBarre = 220;

  conteneur.innerHTML = `
    <svg viewBox="0 0 360 ${donnees.length * 42 + 20}" class="chart__svg" role="img"
         aria-label="Répartition des commandes par statut">
      <title>Répartition des commandes par statut</title>
      ${donnees
        .map((d, index) => {
          const y = 16 + index * 42;
          const largeur = Math.round((d.valeur / max) * largeurBarre);
          return `
            <text x="0" y="${y + 12}" class="chart__label">${d.label}</text>
            <rect x="112" y="${y}" width="${largeurBarre}" height="18" rx="3" class="chart__track"></rect>
            <rect x="112" y="${y}" width="${largeur}" height="18" rx="3" fill="${COULEURS_STATUT[d.code]}"></rect>
            <text x="${352}" y="${y + 13}" text-anchor="end" class="chart__valeur">${d.valeur}</text>`;
        })
        .join("")}
    </svg>
    <p class="chart__legende">${total} commande${total > 1 ? "s" : ""} au total.</p>`;

  conteneur.setAttribute(
    "aria-label",
    `Répartition des commandes : ${donnees
      .map((d) => `${d.label} ${d.valeur}`)
      .join(", ")}.`
  );
}

function peindreGraphiqueRevenus() {
  const conteneur = $("#chart-revenus");
  if (!conteneur) return;

  const jours = [];
  const aujourdhui = new Date();
  for (let decalage = 6; decalage >= 0; decalage--) {
    const date = new Date(aujourdhui);
    date.setDate(aujourdhui.getDate() - decalage);
    jours.push({
      date,
      cle: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(date),
      total: 0,
    });
  }

  commandesStockees()
    .filter((c) => codeStatut(c.statut) === "livree")
    .forEach((commande) => {
      const cle = String(commande.date).slice(0, 10);
      const jour = jours.find((j) => j.cle === cle);
      if (jour) jour.total += commande.prixTotal || 0;
    });

  const max = Math.max(1, ...jours.map((j) => j.total));
  const gauche = 16;
  const bas = 138;
  const largeur = 328;
  const hauteur = 96;

  const points = jours.map((jour, index) => {
    const x = gauche + (index * largeur) / 6;
    const y = bas - (jour.total / max) * hauteur;
    return { ...jour, x, y };
  });

  const ligne = points.map((p) => `${p.x},${p.y}`).join(" ");
  const aire = `${gauche},${bas} ${ligne} ${gauche + largeur},${bas}`;

  conteneur.innerHTML = `
    <svg viewBox="0 0 360 178" class="chart__svg" role="img"
         aria-label="Revenus encaissés sur les sept derniers jours">
      <title>Revenus des 7 derniers jours</title>
      <line x1="${gauche}" y1="${bas}" x2="${gauche + largeur}" y2="${bas}" class="chart__axe"></line>
      <polygon points="${aire}" class="chart__aire"></polygon>
      <polyline points="${ligne}" class="chart__ligne"></polyline>
      ${points
        .map(
          (p) => `
            <circle cx="${p.x}" cy="${p.y}" r="3.5" class="chart__point"></circle>
            <text x="${p.x}" y="${bas + 18}" text-anchor="middle" class="chart__label">${p.label}</text>
            <title>${p.label} : ${formatFCFA(p.total)}</title>`
        )
        .join("")}
      <text x="${gauche}" y="14" class="chart__valeur">${formatFCFA(max)}</text>
    </svg>
    <p class="chart__legende">Total encaissé sur la période : ${formatFCFA(
      jours.reduce((somme, jour) => somme + jour.total, 0)
    )}.</p>`;

  conteneur.setAttribute(
    "aria-label",
    `Revenus des sept derniers jours : ${jours
      .map((j) => `${j.label} ${formatFCFA(j.total)}`)
      .join(", ")}.`
  );
}

/* ---------- Initialisation ---------- */

function initAdmin() {
  // TODO BACK-END PHP : contrôle du rôle admin côté serveur avant tout rendu.
  if (!exigerRole("admin")) return;
  initUI();
  DonneesDemo.amorcer();
  peindreKPI();
  peindreAlerteStock();
  peindreDernieres();
  peindreGraphiqueStatuts();
  peindreGraphiqueRevenus();
}

document.addEventListener("DOMContentLoaded", initAdmin);
