/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/commande.js
   PAGE    : commande.php   (Validation de commande, F-06 / F-07)
   RÔLE    : - validation du formulaire de livraison
             - récapitulatif basé sur window.PRODUITS_BDD via Panier
             - envoi vers api/passer_commande.php
   ============================================================= */

"use strict";

const CHAMPS = [
  { id: "nom", erreurId: "erreur-nom" },
  { id: "contact", erreurId: "erreur-contact" },
  { id: "ville", erreurId: "erreur-ville" },
  { id: "adresse", erreurId: "erreur-adresse" },
];

function definirEtapeStepper(indexActif) {
  $$("#etapes li").forEach((li, index) => {
    if (index === indexActif) {
      li.setAttribute("aria-current", "step");
    } else {
      li.removeAttribute("aria-current");
    }
  });
}

function messageErreur(champ) {
  const valeur = champ.value.trim();

  if (valeur === "") {
    const labelTexte =
      $("label", champ.closest(".field"))?.textContent.trim().toLowerCase() ??
      champ.id;
    return `Le champ « ${labelTexte} » est obligatoire. Merci de le remplir pour continuer.`;
  }

  if (champ.id === "contact") {
    const chiffres = valeur.replace(/[^\d]/g, "");
    if (chiffres.length < 8) {
      return "Numéro incomplet : saisissez au moins 8 chiffres (ex. +225 07 07 07 07 07).";
    }
  }

  return "";
}

function marquerErreur(champ, message) {
  const champDiv = champ.closest(".field");
  const texteErreur = champDiv?.querySelector(".error-msg");
  const valide = message === "";

  champ.setAttribute("aria-invalid", valide ? "false" : "true");
  if (texteErreur) {
    texteErreur.textContent = message;
    texteErreur.dataset.show = String(!valide);
  }
}

function installerValidation() {
  const form = $("#form-commande");
  if (!form) return;

  CHAMPS.forEach(({ id }) => {
    const champ = $(`#${id}`);
    if (!champ) return;
    champ.addEventListener("blur", () => marquerErreur(champ, messageErreur(champ)));
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        marquerErreur(champ, messageErreur(champ));
      }
    });
  });

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    validerEtEnvoyer();
  });
}

function validerFormulaire() {
  let premierInvalide = null;

  CHAMPS.forEach(({ id }) => {
    const champ = $(`#${id}`);
    if (!champ) return;
    const message = messageErreur(champ);
    marquerErreur(champ, message);
    if (message && !premierInvalide) premierInvalide = champ;
  });

  if (premierInvalide) {
    premierInvalide.focus();
    if (typeof secouer === "function") secouer(premierInvalide);
    return false;
  }

  return true;
}

function peindreRecap() {
  const vueConfirmation = $("#vue-confirmation");
  if (vueConfirmation && !vueConfirmation.hidden) {
    return;
  }

  const lignes = typeof Panier !== "undefined" && typeof Panier.lignes === "function"
    ? Panier.lignes()
    : [];
  const vueCommande = $("#vue-commande");
  const commandeVide = $("#commande-vide");
  const recap = $("#recap-commande");

  const estVide = lignes.length === 0;
  definirEtapeStepper(estVide ? 0 : 1);

  if (vueCommande) vueCommande.hidden = estVide;
  if (commandeVide) commandeVide.hidden = !estVide;
  if (!recap) return;

  const sousTotal = typeof Panier !== "undefined" && typeof Panier.sousTotal === "function"
    ? Panier.sousTotal()
    : lignes.reduce((acc, { produit, qte }) => acc + Number(produit?.prix ?? 0) * Number(qte ?? 1), 0);

  recap.innerHTML = `
    <h2 style="font-family:var(--font-display);font-size:1.1rem;">Votre commande</h2>
    <ul class="recap__lines">
      ${lignes
      .map(
        ({ produit, qte }) => `
        <li class="recap__line">
          <span>${Number(qte)} × ${echapperHTML(produit.nom)}</span>
          <span class="num">${formatFCFA(Number(produit.prix ?? 0) * Number(qte))}</span>
        </li>`
      )
      .join("")}
    </ul>
    <div class="summary-row summary-row--total">
      <span>Total</span>
      <span class="num">${formatFCFA(sousTotal)}</span>
    </div>
    <p style="font-size:.8rem;color:var(--clr-muted);">
      Les prix sont figés et le total est recalculé côté serveur lors de l'enregistrement.
    </p>`;
}

async function validerEtEnvoyer() {
  const nbArticles = typeof Panier !== "undefined" && typeof Panier.nombreArticles === "function"
    ? Panier.nombreArticles()
    : 0;

  if (nbArticles === 0) {
    peindreRecap();
    return;
  }

  if (!validerFormulaire()) return;

  const bouton = $("#btn-confirmer");
  const lignes = Panier.lignes();
  const payload = {
    nom: $("#nom").value.trim(),
    contact: $("#contact").value.trim(),
    ville: $("#ville").value.trim(),
    adresse: $("#adresse").value.trim(),
    panier: lignes.map(({ produit, qte }) => ({
      id_produit: Number(produit.id),
      quantite: Number(qte),
    })),
  };

  if (bouton) {
    bouton.disabled = true;
    bouton.textContent = "Enregistrement en cours…";
  }

  try {
    const reponse = await fetch("api/passer_commande.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await reponse.json();

    if (!reponse.ok || !data.ok) {
      if (reponse.status === 401 && data.redirect) {
        Toast.afficher(data.message || "Connexion requise.", "warning");
        window.location.href = data.redirect;
        return;
      }
      throw new Error(data.message || "Impossible d'enregistrer la commande.");
    }

    Panier.vider();

    const cmd = data.commande || {};
    const idCmd = Number(cmd.id_commande ?? 0);
    const confirmation = {
      idCommande: idCmd,
      reference: idCmd > 0 ? `CMD-${String(idCmd).padStart(5, "0")}` : "CMD-CONFIRMEE",
      statut: String(cmd.statut ?? "en attente"),
      prixTotal: Number(
        cmd.prix_total ??
        lignes.reduce((acc, { produit, qte }) => acc + Number(produit.prix ?? 0) * Number(qte), 0)
      ),
      client: {
        nomComplet: payload.nom,
        contact: payload.contact,
        ville: payload.ville,
        adresseLivraison: payload.adresse,
      },
      lignesCommande: lignes.map(({ produit, qte }) => ({
        nomProduit: produit.nom,
        quantite: Number(qte),
        prixTotalLigne: Number(produit.prix ?? 0) * Number(qte),
      })),
    };

    peindreConfirmation(confirmation);
  } catch (err) {
    Toast.afficher(err.message || "Erreur réseau lors de la commande.", "error");
  } finally {
    if (bouton) {
      bouton.disabled = false;
      bouton.textContent = "Confirmer la commande";
    }
  }
}

function peindreConfirmation(commande) {
  const vueCommande = $("#vue-commande");
  const commandeVide = $("#commande-vide");
  const vueConfirmation = $("#vue-confirmation");

  if (vueCommande) vueCommande.hidden = true;
  if (commandeVide) commandeVide.hidden = true;
  if (!vueConfirmation) return;

  vueConfirmation.hidden = false;
  definirEtapeStepper(2);

  const labelStatut = typeof libelleStatut === "function"
    ? libelleStatut(commande.statut)
    : commande.statut;

  vueConfirmation.innerHTML = `
    <div class="confirm-hero">
      <div class="confirm-hero__icon">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </div>
      <h1>Commande confirmée !</h1>
      <p>
        Merci <strong>${echapperHTML(commande.client.nomComplet)}</strong>, votre commande a bien été enregistrée.
        Un livreur vous contactera au <strong>${echapperHTML(commande.client.contact)}</strong> avant la livraison.
      </p>
      <p class="order-ref num">${echapperHTML(commande.reference)}</p>
      <span class="pdp__badge" style="background:#e8f1fd;color:var(--clr-info);">
        Statut : ${echapperHTML(labelStatut)}
      </span>

      <div class="cart-summary" style="position:static;width:100%;text-align:left;">
        <h2 style="font-family:var(--font-display);font-size:1.05rem;">Récapitulatif</h2>
        <ul class="recap__lines">
          ${commande.lignesCommande
      .map(
        (ligne) => `
            <li class="recap__line">
              <span>${ligne.quantite} × ${echapperHTML(ligne.nomProduit)}</span>
              <span class="num">${formatFCFA(ligne.prixTotalLigne)}</span>
            </li>`
      )
      .join("")}
        </ul>
        <div class="summary-row">
          <span>Livraison à</span>
          <span style="text-align:right;">${echapperHTML(
        commande.client.adresseLivraison
      )}, ${echapperHTML(commande.client.ville)}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>Total à payer à la livraison</span>
          <span class="num">${formatFCFA(commande.prixTotal)}</span>
        </div>
      </div>

      <div class="form-actions" style="justify-content:center;margin-top:var(--sp-3);">
        <a class="btn btn--primary" href="commandes.php">Voir mes commandes</a>
        <a class="btn btn--ghost" href="catalogue.php">Continuer mes achats</a>
      </div>
    </div>`;

  window.scrollTo({ top: 0, behavior: "smooth" });
  Toast.afficher(`Commande ${commande.reference} enregistrée avec succès.`, "success");
}

function initCommande() {
  if (typeof initUI === "function") initUI();
  installerValidation();

  document.addEventListener("panier:maj", () => {
    peindreRecap();
  });

  peindreRecap();
}

document.addEventListener("DOMContentLoaded", initCommande);