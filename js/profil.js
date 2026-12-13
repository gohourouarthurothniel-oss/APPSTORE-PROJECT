/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/profil.js
   PAGE    : profil.php   (Profil client synchronisé MySQL)
   ============================================================= */

"use strict";

function marquerErreurProfil(champ, errId, message) {
  const el = $(`#${errId}`);
  if (champ) champ.setAttribute("aria-invalid", message ? "true" : "false");
  if (el) {
    el.textContent = message;
    el.dataset.show = String(Boolean(message));
  }
}

function validerFormProfil() {
  const nomInput = $("#profil-nom");
  const contactInput = $("#profil-contact");
  const locInput = $("#profil-localisation");

  const nomVal = nomInput?.value.trim() ?? "";
  const contactVal = contactInput?.value.trim() ?? "";
  const locVal = locInput?.value.trim() ?? "";
  const chiffres = contactVal.replace(/\D/g, "");

  const msgNom = nomVal ? "" : "Le nom complet est obligatoire.";
  const msgContact = chiffres.length >= 8 ? "" : "Saisissez un numéro de téléphone valide (8 chiffres minimum).";
  const msgLoc = locVal ? "" : "La localisation est obligatoire.";

  marquerErreurProfil(nomInput, "erreur-profil-nom", msgNom);
  marquerErreurProfil(contactInput, "erreur-profil-contact", msgContact);
  marquerErreurProfil(locInput, "erreur-profil-localisation", msgLoc);

  const premierInvalide = msgNom ? nomInput : msgContact ? contactInput : msgLoc ? locInput : null;
  if (premierInvalide) {
    premierInvalide.focus();
    if (typeof secouer === "function") secouer(premierInvalide);
    return false;
  }

  return true;
}

function hydraterProfilInitial() {
  const p = window.PROFIL_CLIENT_BDD;
  if (!p || typeof p !== "object") return;

  const emailEl = $("#profil-email");
  const nomEl = $("#profil-nom");
  const contactEl = $("#profil-contact");
  const locEl = $("#profil-localisation");
  const bienvenueEl = $("#bienvenue-profil");

  if (emailEl && !emailEl.value && p.email) emailEl.value = p.email;
  if (nomEl && !nomEl.value && p.nom) nomEl.value = p.nom;
  if (contactEl && !contactEl.value && p.contact) contactEl.value = p.contact;
  if (locEl && !locEl.value && p.localisation) locEl.value = p.localisation;
  if (bienvenueEl && p.nom) bienvenueEl.textContent = `Bienvenue, ${p.nom} !`;
}

function installerSoumissionProfil() {
  const form = $("#form-profil");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validerFormProfil()) return;

    const btn = $("#btn-enregistrer-profil");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Enregistrement…";
    }

    try {
      const body = new URLSearchParams({
        action: "update_profil",
        nom: $("#profil-nom").value.trim(),
        contact: $("#profil-contact").value.trim(),
        localisation: $("#profil-localisation").value.trim(),
      });

      const res = await fetch("profil.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Impossible de mettre à jour le profil.");
      }

      if (data.profil) {
        window.PROFIL_CLIENT_BDD = { ...window.PROFIL_CLIENT_BDD, ...data.profil };
        const bienvenueEl = $("#bienvenue-profil");
        if (bienvenueEl && data.profil.nom) {
          bienvenueEl.textContent = `Bienvenue, ${data.profil.nom} !`;
        }
      }

      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(data.message || "Profil mis à jour avec succès.", "success");
      }
    } catch (err) {
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(err.message || "Erreur lors de l'enregistrement.", "error");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Enregistrer les modifications";
      }
    }
  });
}

function installerDeconnexionProfil() {
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("#btn-deconnexion-profil, [data-deconnexion]");
    if (!btn) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    btn.disabled = true;
    btn.textContent = "Déconnexion…";

    try {
      let deconnecte = false;

      for (const url of ["deconnexion.php", "backend/deconnexion.php"]) {
        try {
          const r = await fetch(url, {
            method: "POST",
            headers: { "X-Requested-With": "XMLHttpRequest" },
          });
          if (r.ok) {
            deconnecte = true;
            break;
          }
        } catch {
          // Essayer l'URL suivante
        }
      }

      if (!deconnecte) {
        await fetch("profil.php", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: new URLSearchParams({ action: "deconnexion" }).toString(),
        });
      }
    } finally {
      window.location.href = "connexion.php";
    }
  }, true);
}

function initProfil() {
  if (typeof initUI === "function") initUI();
  hydraterProfilInitial();
  installerSoumissionProfil();
  installerDeconnexionProfil();
}

document.addEventListener("DOMContentLoaded", initProfil);