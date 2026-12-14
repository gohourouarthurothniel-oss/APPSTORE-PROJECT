/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/admin.js
   PAGE    : admin.php   (Tableau de bord admin, F-10 -> F-12)
   RÔLE    : affiche les KPI, alertes de stock sous seuil et
             dernières commandes chargées depuis MySQL.
   ============================================================= */

"use strict";

function peindreKPIs() {
  const dash = window.ADMIN_DASHBOARD || {};
  const kpis = dash.kpis || {};

  const elProduits = $("#kpi-produits");
  const elAttente = $("#kpi-attente");
  const elCours = $("#kpi-cours");
  const elCa = $("#kpi-ca");

  if (elProduits) elProduits.textContent = String(Number(kpis.produits_catalogue ?? 0));
  if (elAttente) elAttente.textContent = String(Number(kpis.commandes_en_attente ?? 0));
  if (elCours) elCours.textContent = String(Number(kpis.commandes_en_cours ?? 0));
  if (elCa) elCa.textContent = formatFCFA(Number(kpis.chiffre_affaires ?? 0));
}

function peindreStatutsChart() {
  const conteneur = $("#chart-statuts");
  if (!conteneur) return;

  const kpis = (window.ADMIN_DASHBOARD && window.ADMIN_DASHBOARD.kpis) || {};
  const items = [
    { label: "En attente", val: Number(kpis.commandes_en_attente ?? 0), cls: "is-pending" },
    { label: "En cours", val: Number(kpis.commandes_en_cours ?? 0), cls: "is-active" },
    { label: "Livrées", val: Number(kpis.commandes_livrees ?? 0), cls: "is-done" },
    { label: "Annulées", val: Number(kpis.commandes_annulees ?? 0), cls: "is-cancel" },
  ];

  const maxVal = Math.max(1, ...items.map((i) => i.val));

  conteneur.innerHTML = `
    <div class="bar-chart">
      ${items
      .map((item) => {
        const pct = Math.round((item.val / maxVal) * 100);
        return `
            <div class="bar-chart__row">
              <span class="bar-chart__label">${echapperHTML(item.label)}</span>
              <div class="bar-chart__track">
                <div class="bar-chart__fill ${item.cls}" style="width:${pct}%"></div>
              </div>
              <span class="bar-chart__val num">${item.val}</span>
            </div>`;
      })
      .join("")}
    </div>`;
}

function peindreRevenus7Jours() {
  const conteneur = $("#chart-revenus");
  if (!conteneur) return;

  const commandes = Array.isArray(window.ADMIN_DASHBOARD?.commandes)
    ? window.ADMIN_DASHBOARD.commandes
    : [];

  const aujourdHui = new Date();
  aujourdHui.setHours(0, 0, 0, 0);

  const jours = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(aujourdHui);
    d.setDate(aujourdHui.getDate() - i);
    const cle = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit" });
    jours.push({ cle, label, total: 0 });
  }

  const indexParJour = new Map(jours.map((j) => [j.cle, j]));
  commandes.forEach((cmd) => {
    if (codeStatut(cmd.statut) !== "livree") return;
    const cle = String(cmd.date || "").slice(0, 10);
    const cible = indexParJour.get(cle);
    if (cible) {
      cible.total += Number(cmd.prixTotal ?? 0);
    }
  });

  const maxTotal = Math.max(1, ...jours.map((j) => j.total));

  if (jours.every((j) => j.total === 0)) {
    conteneur.innerHTML = `
      <p style="color:var(--clr-muted);font-size:.92rem;margin:0;">
        Aucune commande livrée sur les 7 derniers jours : le chiffre d'affaires
        apparaîtra ici dès la première livraison.
      </p>`;
    return;
  }

  conteneur.innerHTML = `
    <div class="bar-chart">
      ${jours
      .map((j) => {
        const pct = Math.round((j.total / maxTotal) * 100);
        return `
            <div class="bar-chart__row">
              <span class="bar-chart__label">${echapperHTML(j.label)}</span>
              <div class="bar-chart__track">
                <div class="bar-chart__fill is-done" style="width:${pct}%"></div>
              </div>
              <span class="bar-chart__val num">${formatFCFA(j.total)}</span>
            </div>`;
      })
      .join("")}
    </div>`;
}

function peindreAlerteStock() {
  const notice = $("#alerte-stock");
  const texte = $("#alerte-stock-texte");
  if (!notice || !texte) return;

  const produits = Array.isArray(window.ADMIN_DASHBOARD?.sousSeuil)
    ? window.ADMIN_DASHBOARD.sousSeuil
    : [];

  if (produits.length === 0) {
    notice.className = "notice notice--info";
    texte.textContent = "Tous les produits ont un stock supérieur à leur seuil d'alerte.";
    return;
  }

  notice.className = "notice notice--warning";
  const resume = produits
    .map(
      (p) =>
        `<strong>${echapperHTML(p.nom)}</strong> (${Number(p.stock)} restant(s), seuil ${Number(p.seuilAlerte)})`
    )
    .join(" · ");

  texte.innerHTML = `${produits.length} produit(s) sous le seuil d'alerte : ${resume}. <a href="admin-produits.php" style="font-weight:600;text-decoration:underline;">Gérer les stocks →</a>`;
}

function peindreDernieresCommandes() {
  const tbody = $("#dernieres-commandes");
  if (!tbody) return;

  const commandes = Array.isArray(window.ADMIN_DASHBOARD?.commandes)
    ? window.ADMIN_DASHBOARD.commandes.slice(0, 5)
    : [];

  if (commandes.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center;color:var(--clr-muted);">Aucune commande enregistrée pour le moment.</td>
      </tr>`;
    return;
  }

  tbody.innerHTML = commandes
    .map(
      (cmd) => `
      <tr>
        <td class="num"><strong>${echapperHTML(cmd.reference)}</strong></td>
        <td>${echapperHTML(dateLongue(cmd.date))}</td>
        <td>${echapperHTML(cmd.client)}</td>
        <td class="num">${formatFCFA(cmd.prixTotal)}</td>
        <td>${chipStatutHTML(cmd.statut)}</td>
      </tr>`
    )
    .join("");
}

function initAdminDashboard() {
  if (typeof initUI === "function") initUI();
  peindreKPIs();
  peindreStatutsChart();
  peindreRevenus7Jours();
  peindreAlerteStock();
  peindreDernieresCommandes();
}

document.addEventListener("DOMContentLoaded", initAdminDashboard);