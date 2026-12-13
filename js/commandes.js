/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/commandes.js
   PAGE    : commandes.php   (Historique et suivi des commandes client)
   ============================================================= */

"use strict";

const STATUTS_CLIENT = [
  { valeur: "tous", label: "Toutes" },
  { valeur: "en_attente", label: "En attente" },
  { valeur: "en_cours", label: "En cours" },
  { valeur: "livree", label: "Livrées" },
  { valeur: "annulee", label: "Annulées" },
];

let commandesClient = Array.isArray(window.MES_COMMANDES_BDD)
  ? [...window.MES_COMMANDES_BDD]
  : [];
let filtreStatutClient = "tous";

function normaliserStatutClient(statut) {
  return String(statut || "en_attente")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function formaterMontantClient(montant) {
  const val = Number(montant ?? 0);
  if (typeof formatFCFA === "function") return formatFCFA(val);
  if (typeof formaterPrix === "function") return formaterPrix(val);
  return `${val.toLocaleString("fr-FR")} F CFA`;
}

function badgeStatutClient(statut) {
  const s = normaliserStatutClient(statut);
  if (typeof libelleStatut === "function") {
    const texte = libelleStatut(s);
    const cls =
      s === "livree"
        ? "badge-statut--livree"
        : s === "annulee"
          ? "badge-statut--annulee"
          : "badge-statut--en-cours";
    return `<span class="badge-statut ${cls}">${echapperHTML(texte)}</span>`;
  }

  const cartes = {
    en_attente: { texte: "En attente", cls: "badge-statut--en-cours" },
    en_cours: { texte: "En cours", cls: "badge-statut--en-cours" },
    livree: { texte: "Livrée", cls: "badge-statut--livree" },
    annulee: { texte: "Annulée", cls: "badge-statut--annulee" },
  };
  const info = cartes[s] || { texte: statut || "En attente", cls: "badge-statut--en-cours" };
  return `<span class="badge-statut ${info.cls}">${echapperHTML(info.texte)}</span>`;
}

function peindreFiltresStatut() {
  const conteneur = $("[data-chips-statut]");
  if (!conteneur) return;

  conteneur.innerHTML = STATUTS_CLIENT.map(({ valeur, label }) => {
    const actif = filtreStatutClient === valeur;
    return `
      <button class="chip${actif ? " is-active" : ""}" type="button"
              data-filtre-statut="${valeur}" aria-pressed="${actif}">
        ${echapperHTML(label)}
      </button>`;
  }).join("");
}

function peindreCommandesClient() {
  const liste = $("#liste-commandes");
  const compteur = $("#compte-commandes");
  const vide = $("#commandes-vide");

  const filtrees = commandesClient.filter((cmd) => {
    if (filtreStatutClient === "tous") return true;
    return normaliserStatutClient(cmd.statut) === filtreStatutClient;
  });

  if (compteur) {
    compteur.textContent =
      filtrees.length === 0
        ? "Aucune commande pour ce filtre."
        : `${filtrees.length} commande(s) affichée(s) sur ${commandesClient.length} au total.`;
  }

  if (!liste) return;

  if (filtrees.length === 0) {
    liste.innerHTML = "";
    if (vide) vide.hidden = false;
    return;
  }

  if (vide) vide.hidden = true;

  liste.innerHTML = filtrees
    .map((cmd) => {
      const s = normaliserStatutClient(cmd.statut);
      const peutAnnuler = s === "en_attente";
      const lignes = Array.isArray(cmd.lignesCommande) ? cmd.lignesCommande : [];

      const lignesHtml =
        lignes.length > 0
          ? `<ul class="recap__lines" style="margin-top:var(--sp-3);">
              ${lignes
            .map(
              (l) => `
                <li class="recap__line">
                  <span>${Number(l.quantite || 1)} × ${echapperHTML(l.nomProduit || "Produit")}</span>
                  <span class="num">${formaterMontantClient(
                l.prixTotalLigne ?? Number(l.prixUnitaire || 0) * Number(l.quantite || 1)
              )}</span>
                </li>`
            )
            .join("")}
            </ul>`
          : "";

      return `
        <article class="card" style="padding:var(--sp-4);" data-id-commande="${Number(cmd.id_commande)}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div>
              <strong class="num">${echapperHTML(cmd.reference || `CMD-${cmd.id_commande}`)}</strong>
              ${cmd.date
          ? `<span style="color:var(--clr-muted);font-size:.88rem;margin-left:8px;">${echapperHTML(cmd.date)}</span>`
          : ""
        }
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              ${badgeStatutClient(cmd.statut)}
              <strong class="num">${formaterMontantClient(cmd.prixTotal)}</strong>
            </div>
          </div>

          ${lignesHtml}

          ${peutAnnuler
          ? `<div style="margin-top:var(--sp-3);display:flex;justify-content:flex-end;">
                  <button class="btn btn--ghost" type="button" data-annuler-commande="${Number(cmd.id_commande)}" style="padding:6px 12px;font-size:.85rem;">
                    Annuler la commande
                  </button>
                </div>`
          : ""
        }
        </article>`;
    })
    .join("");
}

function installerEvenementsCommandes() {
  $("[data-chips-statut]")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filtre-statut]");
    if (!btn) return;
    filtreStatutClient = btn.dataset.filtreStatut || "tous";
    peindreFiltresStatut();
    peindreCommandesClient();
  });

  $("#liste-commandes")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-annuler-commande]");
    if (!btn) return;

    const idCommande = Number(btn.dataset.annulerCommande);
    if (!idCommande) return;

    btn.disabled = true;
    btn.textContent = "Annulation…";

    try {
      const res = await fetch("api/commandes.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "annuler", id_commande: idCommande }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Impossible d'annuler cette commande.");
      }

      commandesClient = commandesClient.map((cmd) =>
        Number(cmd.id_commande) === idCommande ? { ...cmd, statut: "annulee" } : cmd
      );
      peindreCommandesClient();
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher("Commande annulée et stock rétabli.", "info");
      }
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Annuler la commande";
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(err.message || "Erreur lors de l'annulation.", "error");
      }
    }
  });
}

function initCommandes() {
  if (typeof initUI === "function") initUI();
  peindreFiltresStatut();
  peindreCommandesClient();
  installerEvenementsCommandes();
}

document.addEventListener("DOMContentLoaded", initCommandes);