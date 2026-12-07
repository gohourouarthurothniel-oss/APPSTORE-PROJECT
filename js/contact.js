/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/contact.js
   PAGE    : contact.html   (Formulaire de contact — exigence F-14)
   MODE    : SIMULATION — le message est stocké localement.
             INTEGRATION BACK-END : POST api/contact.php, le message
             partira vers la boîte de l'administrateur.
   ============================================================= */

"use strict";

const CHAMPS_CONTACT = [
  { id: "c-nom", erreurId: "erreur-c-nom" },
  { id: "c-email", erreurId: "erreur-c-email" },
  { id: "c-sujet", erreurId: "erreur-c-sujet" },
  { id: "c-message", erreurId: "erreur-c-message" },
];

function validerChampContact(champ) {
  const valeur = champ.value.trim();

  if (champ.tagName === "SELECT" && valeur === "") {
    return "Choisissez un sujet pour orienter votre demande vers la bonne équipe.";
  }
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }
  if (champ.id === "c-email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
    return "Adresse e-mail invalide : vérifiez son format (ex. aya.traore@example.com).";
  }
  if (champ.id === "c-message" && valeur.length < 20) {
    return "Message trop court : donnez-nous au moins 20 caractères pour bien comprendre votre demande.";
  }
  return "";
}

function marquerErreurContact(champ, texte) {
  const bloc = champ.closest(".field");
  bloc.querySelector(".error-msg").textContent = texte;
  bloc.querySelector(".error-msg").dataset.show = String(texte !== "");
  champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

function initContact() {
  initUI();
  const form = $("#form-contact");

  CHAMPS_CONTACT.forEach(({ id }) => {
    const champ = $(`#${id}`);
    champ.addEventListener("blur", () =>
      marquerErreurContact(champ, validerChampContact(champ))
    );
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        marquerErreurContact(champ, validerChampContact(champ));
      }
    });
    champ.addEventListener("change", () =>
      marquerErreurContact(champ, validerChampContact(champ))
    );
  });

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();

    let premierInvalide = null;
    const messageObjet = {};

    CHAMPS_CONTACT.forEach(({ id }) => {
      const champ = $(`#${id}`);
      const texte = validerChampContact(champ);
      marquerErreurContact(champ, texte);
      if (texte && !premierInvalide) premierInvalide = champ;
      messageObjet[id] = champ.value.trim();
    });

    if (premierInvalide) {
      premierInvalide.focus();
      secouer(premierInvalide);
      return;
    }

    const messages = JSON.parse(localStorage.getItem(CLE_MESSAGES) || "[]");
    messages.push({
      id: Date.now(),
      date: new Date().toISOString(),
      nom: messageObjet["c-nom"],
      email: messageObjet["c-email"],
      sujet: messageObjet["c-sujet"],
      message: messageObjet["c-message"],
    });
    localStorage.setItem(CLE_MESSAGES, JSON.stringify(messages));

    form.reset();
    Toast.afficher(
      "Message envoyé ! L'administrateur vous répondra sous 24 h ouvrées.",
      "success",
      4200
    );
  });
}

document.addEventListener("DOMContentLoaded", initContact);
