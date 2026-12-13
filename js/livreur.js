/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/livreur.js
   PAGE    : livreur.php   (Espace livreur)
   ============================================================= */

"use strict";

let listeLivraisons = Array.isArray(window.LIVRAISONS_BDD)
  ? [...window.LIVRAISONS_BDD]
  : [];

function formaterMontantLivreur(montant) {
  const val = Number(montant ?? 0);
  if (typeof formaterPrix === "function") {
    return formaterPrix(val);
  }
  return `${val.toLocaleString("fr-FR")} FCFA`;
}

function libelleStatutLivreur(statut) {
  const s = String(statut || "").toLowerCase();
  if (s === "livree") return { texte: "Livrée", classe: "badge-statut--livree" };
  if (s === "annulee") return { texte: "Annulée", classe: "badge-statut--annulee" };
  if (s === "en cours") return { texte: "En cours", classe: "badge-statut--en-cours" };
  return { texte: "En attente", classe: "badge-statut--en-cours" };
}

function peindreLivraisons() {
  const conteneur = $("#liste-livraisons");
  const compteur = $("#compte-livraisons");
  const vide = $("#livraisons-vide");

  const total = listeLivraisons.length;
  const enCours = listeLivraisons.filter((cmd) => {
    const s = String(cmd.statut || "").toLowerCase();
    return s !== "livree" && s !== "annulee";
  }).length;

  if (compteur) {
    compteur.textContent =
      total === 0
        ? "Aucune commande attribuée pour le moment."
        : `${total} commande(s) attribuée(s) dont ${enCours} à livrer.`;
  }

  if (!conteneur) return;

  if (total === 0) {
    conteneur.innerHTML = "";
    if (vide) vide.hidden = false;
    return;
  }

  if (vide) vide.hidden = true;

  conteneur.innerHTML = listeLivraisons
    .map((cmd) => {
      const badge = libelleStatutLivreur(cmd.statut);
      const peutLivrer = String(cmd.statut || "").toLowerCase() !== "livree" &&
        String(cmd.statut || "").toLowerCase() !== "annulee";

      const lignesHtml =
        Array.isArray(cmd.lignes) && cmd.lignes.length > 0
          ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:.92rem;color:var(--clr-muted);">
              ${cmd.lignes
            .map(
              (l) =>
                `<li>${echapperHTML(l.nomProduit)} × ${Number(l.quantite || 1)}</li>`
            )
            .join("")}
            </ul>`
          : "";

      return `
      <article class="card" style="padding:var(--sp-4);" data-id-commande="${Number(cmd.id)}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <strong>Commande #${Number(cmd.id)}</strong>
            ${cmd.dateCommande ? `<span style="color:var(--clr-muted);font-size:.88rem;margin-left:8px;">${echapperHTML(cmd.dateCommande)}</span>` : ""}
            <div style="color:var(--clr-muted);font-size:.9rem;margin-top:4px;">
              Client : <strong>${echapperHTML(cmd.clientNom || "Client")}</strong>
              ${cmd.clientContact ? ` · ${echapperHTML(cmd.clientContact)}` : ""}
            </div>
            ${cmd.adresseLivraison
          ? `<div style="font-size:.9rem;margin-top:4px;">Adresse : ${echapperHTML(cmd.adresseLivraison)}</div>`
          : ""
        }
            ${lignesHtml}
          </div>
          <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:8px;">
            <span class="badge-statut ${badge.classe}">${echapperHTML(badge.texte)}</span>
            <div class="num" style="font-weight:700;">${formaterMontantLivreur(cmd.montantTotal)}</div>
            ${peutLivrer
          ? `<button class="btn btn--primary" type="button" data-confirmer-livraison="${Number(cmd.id)}" style="padding:6px 12px;font-size:.85rem;">Marquer livrée</button>`
          : ""
        }
          </div>
        </div>
      </article>`;
    })
    .join("");
}

function installerEvenementsLivreur() {
  $("#liste-livraisons")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-confirmer-livraison]");
    if (!btn) return;

    const idCommande = Number(btn.dataset.confirmerLivraison);
    if (!idCommande) return;

    btn.disabled = true;
    btn.textContent = "Validation…";

    try {
      const body = new URLSearchParams({
        action: "marquer_livree",
        id_commande: String(idCommande),
      });

      const res = await fetch("livreur.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || "Impossible de mettre à jour la livraison.");
      }

      listeLivraisons = listeLivraisons.map((cmd) =>
        Number(cmd.id) === idCommande ? { ...cmd, statut: "livree" } : cmd
      );
      peindreLivraisons();
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(`Commande #${idCommande} marquée comme livrée.`, "success");
      }
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Marquer livrée";
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(err.message || "Erreur lors de la mise à jour.", "error");
      }
    }
  });
}

function initLivreur() {
  if (typeof initUI === "function") initUI();
  peindreLivraisons();
  installerEvenementsLivreur();
}

document.addEventListener("DOMContentLoaded", initLivreur);