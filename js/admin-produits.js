/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/admin-produits.js
   PAGE    : admin-produits.php   (CRUD Produits + Stock, F-10)
   ============================================================= */

"use strict";

let produitsCatalogue = Array.isArray(window.PRODUITS_BDD)
  ? [...window.PRODUITS_BDD]
  : [];

function normaliserProduit(row) {
  return {
    id: Number(row.Id_Produit ?? row.id ?? 0),
    nom: String(row.Nom_Produit ?? row.nom ?? ""),
    categorie: String(row.Categorie_Produit ?? row.categorie ?? ""),
    description: String(row.Description_Produit ?? row.description ?? ""),
    image: String(row.Image_Produit ?? row.image ?? ""),
    stock: Number(row.Stock_Produit ?? row.stock ?? 0),
    seuilAlerte: Number(row.SeuilAlerte_Produit ?? row.seuilAlerte ?? 5),
    prix: Number(row.PrixUnitaire_Produit ?? row.prix ?? 0),
  };
}

async function rechargerProduits(recherche = "") {
  const url = recherche
    ? `api/produits.php?q=${encodeURIComponent(recherche)}`
    : "api/produits.php";
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.message || "Erreur de chargement des produits.");
  }
  produitsCatalogue = (data.produits || []).map(normaliserProduit);
  peindreProduits();
}

function badgeStockHTML(stock, seuil) {
  if (stock <= 0) {
    return `<span class="badge-statut badge-statut--annulee">Rupture</span>`;
  }
  if (stock <= seuil) {
    return `<span class="badge-statut badge-statut--en_attente">Stock faible</span>`;
  }
  return `<span class="badge-statut badge-statut--livree">En stock</span>`;
}

function peindreProduits() {
  const tbody = $("#lignes-produits");
  const compteur = $("#compte-admin-produits");
  const filtreNom = ($("#ap-recherche")?.value || "").trim().toLowerCase();

  const liste = filtreNom
    ? produitsCatalogue.filter((p) => p.nom.toLowerCase().includes(filtreNom))
    : produitsCatalogue;

  if (compteur) {
    compteur.textContent = `${liste.length} produit(s) affiché(s) sur ${produitsCatalogue.length} au catalogue.`;
  }

  if (!tbody) return;

  if (liste.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;color:var(--clr-muted);">Aucun produit trouvé.</td>
      </tr>`;
    return;
  }

  tbody.innerHTML = liste
    .map((p) => {
      const imgHtml = p.image
        ? `<img src="${echapperHTML(p.image)}" alt="${echapperHTML(p.nom)}" style="width:42px;height:42px;object-fit:cover;border-radius:6px;flex:none;">`
        : `<span style="width:42px;height:42px;display:inline-flex;align-items:center;justify-content:center;background:var(--clr-surface-2);border-radius:6px;flex:none;">📦</span>`;

      return `
      <tr data-id-produit="${p.id}">
        <td>
          <div style="display:flex;align-items:center;gap:var(--sp-3);">
            ${imgHtml}
            <div>
              <strong>${echapperHTML(p.nom)}</strong>
            </div>
          </div>
        </td>
        <td>${echapperHTML(p.categorie)}</td>
        <td class="num">${formatFCFA(p.prix)}</td>
        <td>
          <div style="display:inline-flex;align-items:center;gap:6px;">
            <input type="number" min="0" step="1" value="${p.stock}" data-stock-input="${p.id}" style="width:76px;padding:4px 8px;" aria-label="Stock de ${echapperHTML(p.nom)}">
            <button class="btn btn--outline" type="button" data-maj-stock="${p.id}" style="padding:4px 10px;font-size:.82rem;">OK</button>
          </div>
        </td>
        <td>${badgeStockHTML(p.stock, p.seuilAlerte)}</td>
        <td>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn--ghost" type="button" data-editer-produit="${p.id}" style="padding:4px 10px;font-size:.82rem;">Modifier</button>
            <button class="line-remove" type="button" data-supprimer-produit="${p.id}" style="font-size:.82rem;">Supprimer</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");
}

function resetApercuImage() {
  const inputFile = $("#ap-image");
  const zoneVide = $("#ap-dropzone-vide");
  const zoneApercu = $("#ap-dropzone-apercu");
  const imgApercu = $("#ap-apercu");

  if (inputFile) inputFile.value = "";
  if (imgApercu) imgApercu.removeAttribute("src");
  if (zoneApercu) zoneApercu.hidden = true;
  if (zoneVide) zoneVide.hidden = false;
}

function afficherApercuSource(src) {
  const zoneVide = $("#ap-dropzone-vide");
  const zoneApercu = $("#ap-dropzone-apercu");
  const imgApercu = $("#ap-apercu");
  if (!src || !imgApercu) return;
  imgApercu.src = src;
  if (zoneApercu) zoneApercu.hidden = false;
  if (zoneVide) zoneVide.hidden = true;
}

function ouvrirModalProduit(produit = null) {
  const dialog = $("#dialog-produit");
  const form = $("#form-produit");
  const titre = $("#titre-form-produit");
  const stockWrap = $("#champ-ap-stock-wrap");

  if (!dialog || !form) return;
  form.reset();
  resetApercuImage();

  $$(".error-msg", form).forEach((el) => {
    el.textContent = "";
    el.dataset.show = "false";
  });

  if (produit) {
    if (titre) titre.textContent = `Modifier — ${produit.nom}`;
    $("#ap-id").value = String(produit.id);
    $("#ap-action").value = "update";
    $("#ap-nom").value = produit.nom;
    $("#ap-categorie").value = produit.categorie;
    $("#ap-prix").value = String(produit.prix);
    $("#ap-seuil").value = String(produit.seuilAlerte ?? 5);
    $("#ap-description").value = produit.description;
    if (stockWrap) stockWrap.hidden = true;
    if (produit.image) afficherApercuSource(produit.image);
  } else {
    if (titre) titre.textContent = "Ajouter un produit";
    $("#ap-id").value = "";
    $("#ap-action").value = "create";
    $("#ap-seuil").value = "5";
    if (stockWrap) stockWrap.hidden = false;
  }

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function fermerModalProduit() {
  const dialog = $("#dialog-produit");
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

function validerFormProduit() {
  const nom = $("#ap-nom");
  const categorie = $("#ap-categorie");
  const prix = $("#ap-prix");
  const stock = $("#ap-stock");
  const seuil = $("#ap-seuil");
  const description = $("#ap-description");
  const action = $("#ap-action").value;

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

  setErr(nom, "erreur-ap-nom", nom.value.trim() ? "" : "Le nom du produit est obligatoire.");
  setErr(categorie, "erreur-ap-categorie", categorie.value.trim() ? "" : "La catégorie est obligatoire.");
  setErr(prix, "erreur-ap-prix", Number(prix.value) > 0 ? "" : "Le prix doit être supérieur à 0.");
  if (action === "create") {
    setErr(stock, "erreur-ap-stock", Number(stock.value) >= 0 && stock.value !== "" ? "" : "Le stock initial doit être ≥ 0.");
  }
  setErr(seuil, "erreur-ap-seuil", Number(seuil.value) >= 0 && seuil.value !== "" ? "" : "Le seuil d'alerte doit être ≥ 0.");
  setErr(description, "erreur-ap-description", description.value.trim() ? "" : "La description est obligatoire.");

  return ok;
}

function installerEvenementsProduits() {
  $("#btn-nouveau-produit")?.addEventListener("click", () => ouvrirModalProduit(null));

  $$("[data-fermer-produit]").forEach((btn) => {
    btn.addEventListener("click", fermerModalProduit);
  });

  $("#ap-choisir-image")?.addEventListener("click", () => $("#ap-image")?.click());
  $("#ap-retirer-image")?.addEventListener("click", resetApercuImage);

  $("#ap-image")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    afficherApercuSource(URL.createObjectURL(file));
  });

  $("#ap-recherche")?.addEventListener("input", () => peindreProduits());

  $("#form-produit")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validerFormProduit()) return;

    const form = e.currentTarget;
    const btn = $("#btn-enregistrer-produit");
    const formData = new FormData(form);

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Enregistrement…";
    }

    try {
      const res = await fetch("api/produits.php", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Échec de l'enregistrement.");
      }

      fermerModalProduit();
      await rechargerProduits($("#ap-recherche")?.value.trim() || "");
      Toast.afficher("Produit enregistré dans la base de données.", "success");
    } catch (err) {
      Toast.afficher(err.message || "Erreur lors de l'enregistrement.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Enregistrer le produit";
      }
    }
  });

  $("#lignes-produits")?.addEventListener("click", async (e) => {
    const btnStock = e.target.closest("[data-maj-stock]");
    if (btnStock) {
      const id = Number(btnStock.dataset.majStock);
      const input = $(`[data-stock-input="${id}"]`);
      const nouveauStock = Number(input?.value ?? -1);
      if (nouveauStock < 0) {
        Toast.afficher("Le stock ne peut pas être négatif.", "warning");
        return;
      }

      const fd = new FormData();
      fd.append("action", "stock");
      fd.append("id", String(id));
      fd.append("stock", String(nouveauStock));

      try {
        const res = await fetch("api/produits.php", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.message || "Mise à jour impossible.");
        await rechargerProduits($("#ap-recherche")?.value.trim() || "");
        Toast.afficher("Stock mis à jour en base.", "success");
      } catch (err) {
        Toast.afficher(err.message, "error");
      }
      return;
    }

    const btnEdit = e.target.closest("[data-editer-produit]");
    if (btnEdit) {
      const id = Number(btnEdit.dataset.editerProduit);
      const produit = produitsCatalogue.find((p) => p.id === id);
      if (produit) ouvrirModalProduit(produit);
      return;
    }

    const btnSuppr = e.target.closest("[data-supprimer-produit]");
    if (btnSuppr) {
      const id = Number(btnSuppr.dataset.supprimerProduit);
      if (!window.confirm("Supprimer définitivement ce produit du catalogue ?")) return;

      const fd = new FormData();
      fd.append("action", "delete");
      fd.append("id", String(id));

      try {
        const res = await fetch("api/produits.php", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.message || "Suppression impossible.");
        await rechargerProduits($("#ap-recherche")?.value.trim() || "");
        Toast.afficher("Produit supprimé.", "success");
      } catch (err) {
        Toast.afficher(err.message, "error");
      }
    }
  });
}

function initAdminProduits() {
  if (typeof initUI === "function") initUI();
  peindreProduits();
  installerEvenementsProduits();
}

document.addEventListener("DOMContentLoaded", initAdminProduits);