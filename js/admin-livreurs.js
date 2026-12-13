/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/admin-livreurs.js
   PAGE    : admin-livreurs.php   (Gestion des livreurs, F-12)
   ============================================================= */

"use strict";

let listeLivreurs = Array.isArray(window.LIVREURS_BDD)
  ? [...window.LIVREURS_BDD]
  : [];

function peindreLivreurs() {
  const tbody = $("#lignes-livreurs");
  const compteur = $("#compte-livreurs");

  const actifs = listeLivreurs.filter((l) => Boolean(l.actif)).length;
  if (compteur) {
    compteur.textContent = `${listeLivreurs.length} livreur(s) enregistré(s) dont ${actifs} actif(s).`;
  }

  if (!tbody) return;

  if (listeLivreurs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;color:var(--clr-muted);">Aucun livreur enregistré pour le moment.</td>
      </tr>`;
    return;
  }

  tbody.innerHTML = listeLivreurs
    .map((liv) => {
      const statutBadge = liv.actif
        ? `<span class="badge-statut badge-statut--livree">Actif</span>`
        : `<span class="badge-statut badge-statut--annulee">Inactif</span>`;

      const texteToggle = liv.actif ? "Désactiver" : "Activer";

      return `
      <tr data-id-livreur="${liv.id}">
        <td><strong>${echapperHTML(liv.nom)}</strong></td>
        <td>
          <div>${echapperHTML(liv.email || "")}</div>
          <div class="num" style="font-size:.85rem;color:var(--clr-muted);">${echapperHTML(liv.contact)}</div>
        </td>
        <td>${echapperHTML(liv.localisation)}</td>
        <td class="num">${Number(liv.nbEnCours ?? 0)}</td>
        <td class="num">${Number(liv.nbLivrees ?? 0)}</td>
        <td>${statutBadge}</td>
        <td>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn--ghost" type="button" data-editer-livreur="${liv.id}" style="padding:4px 10px;font-size:.82rem;">Modifier</button>
            <button class="btn btn--outline" type="button" data-toggle-livreur="${liv.id}" style="padding:4px 10px;font-size:.82rem;">${texteToggle}</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");
}

function ouvrirModalLivreur(livreur = null) {
  const dialog = $("#dialog-livreur-form");
  const form = $("#form-livreur");
  const titre = $("#titre-form-livreur");
  const cniWrap = $("#champ-al-cni-wrap");
  const hintMdp = $("#hint-al-mdp");

  if (!dialog || !form) return;
  form.reset();

  $$(".error-msg", form).forEach((el) => {
    el.textContent = "";
    el.dataset.show = "false";
  });

  if (livreur) {
    if (titre) titre.textContent = `Modifier — ${livreur.nom}`;
    $("#al-id").value = String(livreur.id);
    $("#al-action").value = "update";
    $("#al-nom").value = livreur.nom;
    $("#al-email").value = livreur.email || "";
    $("#al-contact").value = livreur.contact;
    $("#al-localisation").value = livreur.localisation;
    $("#al-niveau").value = livreur.niveauEtude || "";
    $("#al-profession").value = livreur.profession || "";
    $("#al-description").value = livreur.description || "";
    $("#al-mdp").value = "";
    if (cniWrap) cniWrap.hidden = true;
    if (hintMdp) {
      hintMdp.textContent = "Laissez vide pour conserver le mot de passe actuel, ou saisissez-en un nouveau (4 caractères min.).";
    }
  } else {
    if (titre) titre.textContent = "Ajouter un livreur";
    $("#al-id").value = "";
    $("#al-action").value = "create";
    $("#al-mdp").value = "";
    if (cniWrap) cniWrap.hidden = false;
    if (hintMdp) {
      hintMdp.textContent = "Obligatoire à la création (4 caractères minimum).";
    }
  }

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function fermerModalLivreur() {
  const dialog = $("#dialog-livreur-form");
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

function validerFormLivreur() {
  const nom = $("#al-nom");
  const email = $("#al-email");
  const contact = $("#al-contact");
  const localisation = $("#al-localisation");
  const cni = $("#al-cni");
  const mdp = $("#al-mdp");
  const action = $("#al-action").value;

  let ok = true;

  const setErr = (input, errId, msg) => {
    const errEl = $(`#${errId}`);
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (errEl) {
      errEl.textContent = msg;
      errEl.dataset.show = String(Boolean(msg));
    }
    if (msg) ok = false;
  };

  setErr(nom, "erreur-al-nom", nom.value.trim() ? "" : "Le nom complet est obligatoire.");

  const emailVal = email.value.trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
  setErr(email, "erreur-al-email", emailOk ? "" : "Saisissez une adresse e-mail valide.");

  const chiffres = contact.value.replace(/[^\d]/g, "");
  setErr(
    contact,
    "erreur-al-contact",
    chiffres.length >= 8 ? "" : "Saisissez un numéro de téléphone valide (au moins 8 chiffres)."
  );

  setErr(
    localisation,
    "erreur-al-localisation",
    localisation.value.trim() ? "" : "La zone ou localisation est obligatoire."
  );

  if (action === "create") {
    setErr(cni, "erreur-al-cni", cni.value.trim() ? "" : "Le numéro de CNI est obligatoire.");
    setErr(
      mdp,
      "erreur-al-mdp",
      mdp.value.length >= 4 ? "" : "Le mot de passe doit contenir au moins 4 caractères."
    );
  } else {
    setErr(cni, "erreur-al-cni", "");
    if (mdp.value.length > 0 && mdp.value.length < 4) {
      setErr(mdp, "erreur-al-mdp", "Le nouveau mot de passe doit contenir au moins 4 caractères.");
    } else {
      setErr(mdp, "erreur-al-mdp", "");
    }
  }

  return ok;
}

function installerEvenementsLivreurs() {
  $("#btn-nouveau-livreur")?.addEventListener("click", () => ouvrirModalLivreur(null));

  $$("[data-fermer-livreur-form]").forEach((btn) => {
    btn.addEventListener("click", fermerModalLivreur);
  });

  $("#form-livreur")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validerFormLivreur()) return;

    const btn = $("#btn-enregistrer-livreur");
    const payload = {
      id: Number($("#al-id").value || 0),
      action: $("#al-action").value,
      nom: $("#al-nom").value.trim(),
      email: $("#al-email").value.trim(),
      contact: $("#al-contact").value.trim(),
      localisation: $("#al-localisation").value.trim(),
      cni: $("#al-cni").value.trim(),
      niveau_etude: $("#al-niveau").value.trim(),
      profession: $("#al-profession").value.trim(),
      description: $("#al-description").value.trim(),
      mot_de_passe: $("#al-mdp").value,
    };

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Enregistrement…";
    }

    try {
      const res = await fetch("api/livreurs.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Échec de l'enregistrement.");
      }

      if (Array.isArray(data.livreurs)) {
        listeLivreurs = data.livreurs;
      }
      fermerModalLivreur();
      peindreLivreurs();
      Toast.afficher("Livreur enregistré en base de données.", "success");
    } catch (err) {
      Toast.afficher(err.message || "Erreur lors de l'enregistrement.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Enregistrer";
      }
    }
  });

  $("#lignes-livreurs")?.addEventListener("click", async (e) => {
    const btnEdit = e.target.closest("[data-editer-livreur]");
    if (btnEdit) {
      const id = Number(btnEdit.dataset.editerLivreur);
      const liv = listeLivreurs.find((l) => Number(l.id) === id);
      if (liv) ouvrirModalLivreur(liv);
      return;
    }

    const btnToggle = e.target.closest("[data-toggle-livreur]");
    if (btnToggle) {
      const id = Number(btnToggle.dataset.toggleLivreur);
      try {
        const res = await fetch("api/livreurs.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle", id }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.message || "Changement de statut impossible.");
        }
        if (Array.isArray(data.livreurs)) {
          listeLivreurs = data.livreurs;
        }
        peindreLivreurs();
        Toast.afficher("Statut du livreur mis à jour.", "success");
      } catch (err) {
        Toast.afficher(err.message, "error");
      }
    }
  });
}

function initAdminLivreurs() {
  if (typeof initUI === "function") initUI();
  peindreLivreurs();
  installerEvenementsLivreurs();
}

document.addEventListener("DOMContentLoaded", initAdminLivreurs);