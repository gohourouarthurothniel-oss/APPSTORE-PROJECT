/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/admin-commandes.js
   PAGE    : admin-commandes.php   (Validation, livreur, annulation, F-11)
   ============================================================= */

"use strict";

let commandesAdmin = Array.isArray(window.ADMIN_COMMANDES_BDD)
  ? [...window.ADMIN_COMMANDES_BDD]
  : [];
const livreursDisponibles = Array.isArray(window.LIVREURS_ACTIFS_BDD)
  ? window.LIVREURS_ACTIFS_BDD
  : [];

let commandeSelectionnee = null;

function filtreStatutAdmin() {
  const actif = $("[data-chips-admin] [aria-pressed=\"true\"]");
  return actif ? actif.dataset.statut : "tous";
}

function peindreChipsAdmin() {
  const conteneur = $("[data-chips-admin]");
  if (!conteneur) return;

  const courant = filtreStatutAdmin();
  const options = [
    { code: "tous", label: "Toutes" },
    { code: "en_attente", label: "En attente" },
    { code: "en_cours", label: "En cours" },
    { code: "livree", label: "Livrées" },
    { code: "annulee", label: "Annulées" },
  ];

  conteneur.innerHTML = options
    .map(
      (opt) =>
        `<button class="chip" type="button" data-statut="${opt.code}" aria-pressed="${courant === opt.code}">${opt.label}</button>`
    )
    .join("");
}

async function rechargerCommandesAdmin() {
  const statut = filtreStatutAdmin();
  const url = `api/admin_commandes.php?statut=${encodeURIComponent(statut)}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.message || "Erreur de chargement des commandes.");
  }
  commandesAdmin = Array.isArray(data.commandes) ? data.commandes : [];
  peindreCommandesAdmin();
}

function peindreCommandesAdmin() {
  const conteneur = $("#liste-admin-commandes");
  const vide = $("#admin-commandes-vide");
  const compteur = $("#compte-admin-commandes");
  const statutFiltre = filtreStatutAdmin();

  const liste =
    statutFiltre === "tous"
      ? commandesAdmin
      : commandesAdmin.filter((c) => codeStatut(c.statut) === statutFiltre);

  if (compteur) {
    compteur.textContent = `${liste.length} commande(s) affichée(s).`;
  }

  if (vide) vide.hidden = liste.length > 0;
  if (!conteneur) return;

  conteneur.innerHTML = liste
    .map((cmd) => {
      const st = codeStatut(cmd.statut);
      const peutValider = st === "en_attente";
      const peutAnnuler = st === "en_attente" || st === "en_cours";

      return `
      <article class="cart-summary" style="position:static;align-content:start;">
        <div style="display:flex;flex-wrap:wrap;gap:var(--sp-3);justify-content:space-between;align-items:center;">
          <div>
            <span style="font-size:.78rem;color:var(--clr-muted);">
              ${echapperHTML(dateLongue(cmd.date))} · Client : <strong>${echapperHTML(cmd.client)}</strong>
              ${cmd.livreur ? ` · Livreur : <strong>${echapperHTML(cmd.livreur)}</strong>` : ""}
            </span>
            <h2 style="font-family:var(--font-display);font-size:1.08rem;">
              Réf. <span class="num">${echapperHTML(cmd.reference)}</span>
            </h2>
          </div>
          ${chipStatutHTML(cmd.statut)}
        </div>

        <ul class="recap__lines" style="margin-block:var(--sp-2);">
          ${(cmd.lignesCommande || [])
          .map(
            (ligne) => `
            <li class="recap__line">
              <span>${ligne.quantite} × ${echapperHTML(ligne.nomProduit)}</span>
              <span class="num">${formatFCFA(ligne.prixTotalLigne)}</span>
            </li>`
          )
          .join("")}
        </ul>

        <div class="summary-row summary-row--total">
          <span>Total</span>
          <span class="num">${formatFCFA(cmd.prixTotal)}</span>
        </div>

        <div class="form-actions" style="margin-top:var(--sp-2);">
          ${peutValider
          ? `<button class="btn btn--primary" type="button" data-ouvrir-livreur="${cmd.id_commande}">Valider &amp; attribuer un livreur</button>`
          : ""
        }
          ${peutAnnuler
          ? `<button class="btn btn--ghost" type="button" data-annuler-commande="${cmd.id_commande}">Annuler la commande</button>`
          : ""
        }
        </div>
      </article>`;
    })
    .join("");
}

function ouvrirDialogLivreur(idCommande) {
  const cmd = commandesAdmin.find((c) => Number(c.id_commande) === Number(idCommande));
  const dialog = $("#dialog-livreur");
  const texte = $("#dialog-livreur-texte");
  const liste = $("#liste-livreurs-dispo");

  if (!cmd || !dialog || !liste) return;
  commandeSelectionnee = cmd;

  if (texte) {
    texte.textContent = `Choisissez un livreur actif pour la commande ${cmd.reference} (${cmd.client} — ${formatFCFA(cmd.prixTotal)}).`;
  }

  if (livreursDisponibles.length === 0) {
    liste.innerHTML = `<p style="color:var(--clr-muted);">Aucun livreur actif disponible. Ajoutez-en un dans la section Livreurs.</p>`;
  } else {
    liste.innerHTML = livreursDisponibles
      .map(
        (liv) => `
        <button class="btn btn--outline" type="button" data-choisir-livreur="${liv.id}" style="justify-content:space-between;width:100%;text-align:left;">
          <span>
            <strong>${echapperHTML(liv.nom)}</strong> · ${echapperHTML(liv.localisation)} (${echapperHTML(liv.contact)})
          </span>
          <span class="num">${liv.nbEnCours} en cours</span>
        </button>`
      )
      .join("");
  }

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function fermerDialogLivreur() {
  const dialog = $("#dialog-livreur");
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
  commandeSelectionnee = null;
}

function installerEvenementsCommandes() {
  $("[data-chips-admin]")?.addEventListener("click", async (e) => {
    const chip = e.target.closest("[data-statut]");
    if (!chip) return;
    majChipsActifs("[data-chips-admin]", chip.dataset.statut);
    try {
      await rechargerCommandesAdmin();
    } catch (err) {
      Toast.afficher(err.message, "error");
    }
  });

  $("#liste-admin-commandes")?.addEventListener("click", async (e) => {
    const btnLivreur = e.target.closest("[data-ouvrir-livreur]");
    if (btnLivreur) {
      ouvrirDialogLivreur(Number(btnLivreur.dataset.ouvrirLivreur));
      return;
    }

    const btnAnnuler = e.target.closest("[data-annuler-commande]");
    if (btnAnnuler) {
      const idCommande = Number(btnAnnuler.dataset.annulerCommande);
      if (!window.confirm("Annuler cette commande et rétablir le stock des produits ?")) {
        return;
      }

      try {
        const res = await fetch("api/admin_commandes.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "annuler", id_commande: idCommande }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.message || "Annulation impossible.");
        }
        await rechargerCommandesAdmin();
        Toast.afficher("Commande annulée et stock rétabli.", "success");
      } catch (err) {
        Toast.afficher(err.message, "error");
      }
    }
  });

  $("#liste-livreurs-dispo")?.addEventListener("click", async (e) => {
    const btnChoisir = e.target.closest("[data-choisir-livreur]");
    if (!btnChoisir || !commandeSelectionnee) return;

    const idLivreur = Number(btnChoisir.dataset.choisirLivreur);
    const idCommande = Number(commandeSelectionnee.id_commande);

    try {
      const res = await fetch("api/admin_commandes.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "valider",
          id_commande: idCommande,
          id_livreur: idLivreur,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Validation impossible.");
      }

      fermerDialogLivreur();
      await rechargerCommandesAdmin();
      Toast.afficher("Commande validée et attribuée au livreur.", "success");
    } catch (err) {
      Toast.afficher(err.message, "error");
    }
  });

  $$("[data-fermer-dialog]").forEach((btn) => {
    btn.addEventListener("click", fermerDialogLivreur);
  });
}

function initAdminCommandes() {
  if (typeof initUI === "function") initUI();
  peindreChipsAdmin();
  peindreCommandesAdmin();
  installerEvenementsCommandes();
}

document.addEventListener("DOMContentLoaded", initAdminCommandes);