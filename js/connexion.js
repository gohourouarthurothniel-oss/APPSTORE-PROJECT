/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/connexion.js
   PAGE    : connexion.php (F-01 Inscription / F-02 Connexion)
   MODE    : BACK-END PHP — l'authentification et la session sont
             gérées côté serveur dans connexion.php.
   ============================================================= */

"use strict";

const CHAMPS_INSCRIPTION = [
  { id: "nom-inscription", erreurId: "erreur-nom-inscription" },
  { id: "naissance-inscription", erreurId: "erreur-naissance-inscription" },
  { id: "contact-inscription", erreurId: "erreur-contact-inscription" },
  { id: "email-inscription", erreurId: "erreur-email-inscription" },
  { id: "localisation-inscription", erreurId: "erreur-localisation-inscription" },
  { id: "mdp-inscription", erreurId: "erreur-mdp-inscription" },
  { id: "mdp2-inscription", erreurId: "erreur-mdp2-inscription" },
];

const ICONE_OEIL = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICONE_OEIL_BARRE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a17.8 17.8 0 0 1-2.2 3.2"/><path d="M6.6 6.6C3.6 8.5 2 12 2 12s3.5 8 10 8a10.7 10.7 0 0 0 4.2-.9"/></svg>`;

/* ---------- Utilitaires de validation ---------- */

function validerChamp(champ) {
  const valeur = champ.value.trim();

  if (champ.type === "checkbox") {
    return champ.checked ? "" : "Merci d'accepter les conditions pour créer un compte.";
  }
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }
  if (champ.id.includes("email")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
      return "Adresse e-mail invalide : vérifiez son format (ex. aya.traore@example.com).";
    }
  }
  if (champ.id.includes("contact")) {
    if (valeur.replace(/[^\d]/g, "").length < 8) {
      return "Numéro incomplet : saisissez au moins 8 chiffres (ex. +225 05 44 55 66 77).";
    }
  }
  if (champ.id.includes("mdp") && champ.id.includes("inscription") && !champ.id.includes("mdp2")) {
    if (valeur.length < 8) {
      return "Mot de passe trop court : utilisez 8 caractères minimum, avec lettres et chiffres.";
    }
    if (!/[a-zA-Z]/.test(valeur) || !/\d/.test(valeur)) {
      return "Mot de passe fragile : mélangez lettres et chiffres pour plus de sécurité.";
    }
  }
  if (champ.id.includes("naissance")) {
    if (new Date(valeur) >= new Date()) {
      return "Date de naissance invalide : elle doit être antérieure à aujourd'hui.";
    }
  }
  return "";
}

function marquerErreur(champ, texte) {
  const bloc = champ.closest(".field");
  const cible = bloc
    ? bloc.querySelector(".error-msg")
    : $("#erreur-conditions");
  if (!cible) return;
  cible.textContent = texte;
  cible.dataset.show = String(texte !== "");
  if (bloc) champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

function verifierChamp(champ) {
  const message = validerChamp(champ);
  marquerErreur(champ, message);
  return message === "";
}

function installerValidationDynamique(champs) {
  champs.forEach(({ id }) => {
    const champ = $(`#${id}`);
    if (!champ) return;
    champ.addEventListener("blur", () => verifierChamp(champ));
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") verifierChamp(champ);
    });
  });
}

/* ---------- Onglets ---------- */

function installerOnglets() {
  const onglets = $$(".tabs [role=tab]");

  const activer = (onglet) => {
    onglets.forEach((tab) => {
      const actif = tab === onglet;
      tab.setAttribute("aria-selected", String(actif));
      tab.tabIndex = actif ? 0 : -1;
      const panneau = $(`#${tab.getAttribute("aria-controls")}`);
      if (panneau) panneau.hidden = !actif;
    });
    onglet.focus();
  };

  onglets.forEach((onglet, index) => {
    onglet.addEventListener("click", () => activer(onglet));
    onglet.addEventListener("keydown", (evenement) => {
      if (evenement.key === "ArrowRight" || evenement.key === "ArrowLeft") {
        evenement.preventDefault();
        activer(onglets[(index + 1) % onglets.length]);
      }
    });
  });
}

/* ---------- Afficher / masquer les mots de passe ---------- */

function installerTogglesMotDePasse() {
  $$("[data-toggle-password]").forEach((bouton) => {
    const champ = $(`#${bouton.dataset.togglePassword}`);
    if (!champ) return;
    bouton.addEventListener("click", () => {
      const visible = champ.type === "password";
      champ.type = visible ? "text" : "password";
      bouton.setAttribute("aria-pressed", String(visible));
      bouton.setAttribute(
        "aria-label",
        visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
      );
      bouton.innerHTML = visible ? ICONE_OEIL_BARRE : ICONE_OEIL;
      champ.focus();
    });
  });
}

/* ---------- Mot de passe oublié ---------- */

function installerMotDePasseOublie() {
  const dialogue = $("#dialog-reset");
  const form = $("#form-reset");
  const champ = $("#reset-identifiant");
  if (!dialogue || !form || !champ) return;

  $("#lien-mdp-oublie")?.addEventListener("click", () => {
    form.reset();
    marquerErreurReset("");
    dialogue.showModal();
    champ.focus();
  });

  $("[data-fermer-reset]")?.addEventListener("click", () => dialogue.close());

  function marquerErreurReset(message) {
    const cible = $("#erreur-reset-identifiant");
    if (!cible) return;
    cible.textContent = message;
    cible.dataset.show = String(message !== "");
    champ.setAttribute("aria-invalid", message === "" ? "false" : "true");
  }

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    const valeur = champ.value.trim();
    if (valeur === "") {
      marquerErreurReset("Indiquez votre e-mail ou votre numéro de téléphone.");
      champ.focus();
      return;
    }
    if (valeur.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
      marquerErreurReset("Adresse e-mail invalide : vérifiez son format.");
      champ.focus();
      return;
    }

    marquerErreurReset("");
    dialogue.close();
    Toast.afficher(
      "Si un compte correspond à cette information, un lien de réinitialisation vient d'être envoyé.",
      "success",
      4800
    );
  });
}

/* ---------- Connexion & Inscription (soumission native vers PHP) ---------- */

function installerFormulairesPHP() {
  const formConnexion = $("#form-connexion");
  const formInscription = $("#form-inscription");

  if (formConnexion) {
    const email = $("#email-connexion");
    const motDePasse = $("#mdp-connexion");
    [email, motDePasse].forEach((champ) => {
      champ?.addEventListener("input", () => {
        if (champ.getAttribute("aria-invalid") === "true") verifierChamp(champ);
      });
    });
  }

  if (formInscription) {
    installerValidationDynamique(CHAMPS_INSCRIPTION);
    $("#conditions")?.addEventListener("change", () => verifierChamp($("#conditions")));
  }
}

/* ---------- Liens de bascule ---------- */

function installerBasculeCompte() {
  $$("[data-bascule-tab]").forEach((lien) => {
    lien.addEventListener("click", () => {
      const onglet = $(`#${lien.dataset.basculeTab}`);
      if (onglet) onglet.click();
    });
  });

  if (location.hash === "#inscription") {
    const onglet = $("#tab-inscription");
    if (onglet && onglet.getAttribute("aria-selected") !== "true") {
      onglet.click();
    }
  }
}

/* ---------- Initialisation ---------- */

function initConnexion() {
  if (typeof initUI === "function") initUI();
  installerOnglets();
  installerTogglesMotDePasse();
  installerFormulairesPHP();
  installerMotDePasseOublie();
  installerBasculeCompte();
}

document.addEventListener("DOMContentLoaded", initConnexion);