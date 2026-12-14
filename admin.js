
const API = "https://script.google.com/macros/s/AKfycbyv3i73OJKj3F468a4BkvkYGqfTaxjdaPYD-Hy1DKWkUHwVoPsk5NX-MjrxJZ7zXb57/exec";

let produits = [];
let commandes = [];
let historique = [];

// ================================================
// 1. COMMUNICATION AVEC GOOGLE APPS SCRIPT
// ================================================

async function envoyerRequete(donnees) {
  const reponseServeur = await fetch(API, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(donnees)
  });

  if (!reponseServeur.ok) {
    throw new Error("Erreur HTTP : " + reponseServeur.status);
  }

  return await reponseServeur.json();
}

// ================================================
// 2. CONNEXION ADMINISTRATEUR
// ================================================

async function verifierMdp() {
  const champ = document.getElementById("mdp");
  const motDePasse = champ.value.trim();

  if (!motDePasse) {
    alert("Veuillez saisir votre mot de passe.");
    return;
  }

  try {
    const resultat = await envoyerRequete({
      type: "adminLogin",
      password: motDePasse
    });

    if (!resultat.ok) {
      alert(resultat.error || "Mot de passe incorrect.");
      return;
    }

    sessionStorage.setItem("tokenABLAVI", resultat.token);

    document.getElementById("login").style.display = "none";
    document.getElementById("admin").classList.remove("admin-cache");

    champ.value = "";

    await chargerTout();

  } catch (erreur) {
    console.error(erreur);
    alert("Impossible de contacter le serveur. Vérifiez votre connexion.");
  }
}

// ================================================
// 3. DÉCONNEXION
// ================================================

function deconnexion() {
  sessionStorage.removeItem("tokenABLAVI");

  produits = [];
  commandes = [];
  historique = [];

  document.getElementById("admin").classList.add("admin-cache");
  document.getElementById("login").style.display = "block";

  const champ = document.getElementById("mdp");

  if (champ) {
    champ.value = "";
  }
}

// ================================================
// 4. CHARGEMENT DES DONNÉES
// ================================================

async function chargerTout() {
  const token = sessionStorage.getItem("tokenABLAVI");

  if (!token) {
    deconnexion();
    return;
  }

  try {
    const data = await envoyerRequete({
      type: "adminData",
      token: token
    });

    if (!data.ok) {
      alert(data.error || "Session expirée.");
      deconnexion();
      return;
    }

    produits = data.produits || [];
    commandes = data.commandes || [];
    historique = data.historique || [];

    afficherDashboard();
    afficherCommandes();
    afficherHistorique();
    afficherStock();
    afficherProduitsAjoutes();
    afficherPromos();

  } catch (erreur) {
    console.error("Erreur de chargement :", erreur);
    alert("Erreur lors du chargement des données.");
  }
}

// ================================================
// 5. OUTILS D'AFFICHAGE
// ================================================

function securiserTexte(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caractere]);
}

function formaterPrix(prix) {
  return (Number(prix) || 0).toLocaleString("fr-FR") + " F";
}

function lienImageSecurise(url) {
  try {
    const adresse = new URL(String(url || ""));

    if (
      adresse.protocol === "https:" ||
      adresse.protocol === "http:"
    ) {
      return adresse.href;
    }

  } catch (erreur) {
    return "";
  }

  return "";
}

// ================================================
// 6. TABLEAU DE BORD
// ================================================

function afficherDashboard() {

  const epuises = produits.filter(
    p => Number(p.stock) <= 0
  ).length;

  const totalVentes = historique.reduce(
    (total, commande) =>
      total + (Number(commande.total) || 0),
    0
  );

  const set = (id, valeur) => {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = valeur;
    }
  };

  set("dash-ventes", formaterPrix(totalVentes));
  set("dash-commandes", commandes.length);
  set("dash-produits", produits.length);
  set("dash-epuises", epuises);

  set("nb-commandes", commandes.length);

  set(
    "nb-commandes-section",
    commandes.length + " commande(s)"
  );

  set("nb-historique", historique.length);

  set(
    "nb-historique-section",
    historique.length + (
      historique.length > 1
        ? " commandes livrées"
        : " commande livrée"
    )
  );

  afficherProduitPlusVendu();

  const zone = document.getElementById("dernieres-commandes");

  if (zone) {
    zone.innerHTML = commandes.length
      ? commandes.slice(-3).reverse().map(c => `
          <div class="carte">
            <b>${securiserTexte(c.idCommande)}</b>
            <br>
            Client : ${securiserTexte(c.nomClient)}
            <br>
            Total : <b>${formaterPrix(c.total)}</b>
          </div>
        `).join("")
      : "<p>Aucune commande en cours.</p>";
  }
}

// ================================================
// 7. PRODUIT LE PLUS VENDU
// ================================================

function afficherProduitPlusVendu() {

  const zone = document.getElementById("top-produit");

  if (!zone) return;

  const ventesProduits = {};

  historique.forEach(commande => {

    const contenu = commande.produits || "";

    const articles = Array.isArray(contenu)
      ? contenu
      : String(contenu).split(",");

    articles.forEach(article => {

      const texte = String(article).trim();

      if (!texte) return;

      const correspondance = texte.match(
        /^(.*?)\s+x\s*(\d+)\s*$/i
      );

      let nom;
      let quantite;

      if (correspondance) {
        nom = correspondance[1].trim();
        quantite = Number(correspondance[2]);
      } else {
        nom = texte;
        quantite = 1;
      }

      if (!nom || !quantite || quantite <= 0) return;

      const cle = nom.toLowerCase();

      if (!ventesProduits[cle]) {
        ventesProduits[cle] = {
          nom: nom,
          quantite: 0
        };
      }

      ventesProduits[cle].quantite += quantite;
    });
  });

  const classement = Object.values(ventesProduits)
    .sort((a, b) => b.quantite - a.quantite);

  if (classement.length === 0) {
    zone.innerHTML = "<p>Aucune vente livrée pour le moment.</p>";
    return;
  }

  const meilleur = classement[0];

  zone.innerHTML = `
    <div class="carte">
      <h3>🏆 ${securiserTexte(meilleur.nom)}</h3>
      <p>
        Quantité vendue :
        <b>${meilleur.quantite}</b>
      </p>
      <p>Produit le plus vendu de la boutique.</p>
    </div>
  `;
}

// ================================================
// 8. AFFICHAGE DES COMMANDES EN COURS
// ================================================

function afficherCommandes() {

  const zone = document.getElementById("liste-commandes");

  if (!zone) return;

  if (!commandes.length) {
    zone.innerHTML = "<p>Aucune commande en attente.</p>";
    return;
  }

  zone.innerHTML = commandes.map(c => `

    <div class="carte">

      <b>${securiserTexte(c.idCommande)}</b>
      -
      ${securiserTexte(c.nomClient)}

      <br>

      Téléphone :
      ${securiserTexte(c.telephone || "Non renseigné")}

      <br>

      Produits :
      ${securiserTexte(c.produits)}

      <br>

      Total :
      <b>${formaterPrix(c.total)}</b>

      <br>

      Paiement :
      ${securiserTexte(c.paiement)}

      <br>

      Livraison :
      ${securiserTexte(c.adresse)}

      <br>

      Statut :
      ${securiserTexte(c.statut)}

    </div>

  `).join("");
}

// ================================================
// 9. AFFICHAGE DE L'HISTORIQUE
// ================================================

function afficherHistorique() {

  const zone = document.getElementById("liste-historique");

  if (!zone) return;

  const compteur = historique.length;

  const nb = document.getElementById("nb-historique");
  const nbSection = document.getElementById("nb-historique-section");

  if (nb) {
    nb.textContent = compteur;
  }

  if (nbSection) {
    nbSection.textContent = compteur + (
      compteur > 1
        ? " commandes livrées"
        : " commande livrée"
    );
  }

  if (compteur === 0) {
    zone.innerHTML = `
      <p>Aucune commande livrée pour le moment.</p>
    `;
    return;
  }

  zone.innerHTML = historique.slice().reverse().map(c => `

    <div class="carte">

      <b>Commande : ${securiserTexte(c.idCommande)}</b>

      <br>

      Client :
      ${securiserTexte(c.nomClient)}

      <br>

      Téléphone :
      ${securiserTexte(c.telephone || "Non renseigné")}

      <br>

      Produits :
      ${securiserTexte(c.produits)}

      <br>

      Total :
      <b>${formaterPrix(c.total)}</b>

      <br>

      Paiement :
      ${securiserTexte(c.paiement)}

      <br>

      Lieu de livraison :
      ${securiserTexte(c.adresse)}

      <br>

      Statut :
      <b>${securiserTexte(c.statut || "Livrée")}</b>

    </div>

  `).join("");
}

// ================================================
// 10. AFFICHAGE ET GESTION DU STOCK
// ================================================

function afficherStock() {

  const zone = document.getElementById("liste-admin");

  if (!zone) return;

  if (!produits.length) {
    zone.innerHTML = "<p>Aucun produit disponible.</p>";
    return;
  }

  zone.innerHTML = produits.map(p => {

    const stock = Number(p.stock) || 0;

    const statutStock = stock <= 0
      ? "❌ ÉPUISÉ"
      : stock <= 5
        ? "⚠️ STOCK FAIBLE"
        : "✅ DISPONIBLE";

    return `

      <div class="carte" data-produit-id="${securiserTexte(p.id)}">

        <h3>${securiserTexte(p.nom)}</h3>

        <p>
          <b>Référence :</b>
          ${securiserTexte(p.id)}
        </p>

        <p>
          <b>Prix :</b>
          ${formaterPrix(p.prix)}
        </p>

        <p>
          <b>Ancien prix :</b>
          ${Number(p.ancienPrix) > 0
            ? formaterPrix(p.ancienPrix)
            : "Aucun"
          }
        </p>

        <p>
          <b>Catégorie :</b>
          ${securiserTexte(p.categorie)}
        </p>

        <p>
          <b>Stock disponible :</b>
          ${stock}
        </p>

        <p>
          <b>État du stock :</b>
          ${statutStock}
        </p>

        <hr>

        <label>
          Quantité à ajouter :
        </label>

        <input
          type="number"
          class="quantite-reappro"
          min="1"
          step="1"
          value="10"
          style="width:100%;padding:10px;margin:8px 0;"
        >

        <button
          type="button"
          class="btn-stock-ajouter"
          style="padding:10px 15px;cursor:pointer;"
        >
          ＋ Ajouter au stock
        </button>

      </div>

    `;

  }).join("");

  // Activation des boutons de réapprovisionnement
  zone.querySelectorAll(".btn-stock-ajouter").forEach(bouton => {

    bouton.addEventListener("click", async function () {

      const carte = this.closest("[data-produit-id]");

      if (!carte) return;

      const id = carte.dataset.produitId;

      const champ = carte.querySelector(".quantite-reappro");

      await ajouterAuStock(id, champ, this);

    });

  });
}

// ================================================
// 11. AJOUTER UNE QUANTITÉ AU STOCK
// ================================================

async function ajouterAuStock(id, champ, bouton) {

  const token = sessionStorage.getItem("tokenABLAVI");

  if (!token) {
    alert("Votre session a expiré. Veuillez vous reconnecter.");
    deconnexion();
    return;
  }

  const quantite = Number(champ.value);

  if (
    champ.value.trim() === "" ||
    !Number.isSafeInteger(quantite) ||
    quantite <= 0
  ) {
    alert("Veuillez saisir une quantité entière supérieure à zéro.");
    champ.focus();
    return;
  }

  const confirmation = confirm(
    "Voulez-vous ajouter " + quantite +
    " unité(s) au stock de ce produit ?"
  );

  if (!confirmation) return;

  bouton.disabled = true;
  bouton.textContent = "Enregistrement...";

  try {

    const resultat = await envoyerRequete({

      type: "updateStock",

      token: token,

      id: id,

      delta: quantite

    });

    if (!resultat.ok) {
      alert(resultat.error || "Impossible de modifier le stock.");
      return;
    }

    alert("Stock mis à jour avec succès !");

    await chargerTout();

  } catch (erreur) {

    console.error("Erreur de mise à jour du stock :", erreur);

    alert("Une erreur est survenue pendant la modification du stock.");

  } finally {

    bouton.disabled = false;
    bouton.textContent = "＋ Ajouter au stock";

  }
}

// ================================================
// 12. AFFICHAGE DES PRODUITS AJOUTÉS
// ================================================

function afficherProduitsAjoutes() {

  const zone = document.getElementById("liste-mes-produits");

  if (!zone) return;

  if (!produits.length) {
    zone.innerHTML = "<p>Aucun produit enregistré.</p>";
    return;
  }

  zone.innerHTML = produits.map(p => {

    const image = lienImageSecurise(p.image);

    return `

      <div class="carte">

        <h3>${securiserTexte(p.nom)}</h3>

        <p>
          <b>ID du produit :</b>
          ${securiserTexte(p.id)}
        </p>

        ${image ? `
          <p>
            <img
              src="${securiserTexte(image)}"
              alt="${securiserTexte(p.nom)}"
              loading="lazy"
              style="width:100px;height:100px;object-fit:cover;border-radius:8px;"
            >
          </p>
        ` : `
          <p>Image non renseignée.</p>
        `}

        <p>
          <b>Prix actuel :</b>
          ${formaterPrix(p.prix)}
        </p>

        <p>
          <b>Ancien prix :</b>
          ${Number(p.ancienPrix) > 0
            ? formaterPrix(p.ancienPrix)
            : "Aucun"
          }
        </p>

        <p>
          <b>Catégorie :</b>
          ${securiserTexte(p.categorie)}
        </p>

        <p>
          <b>Stock :</b>
          ${Number(p.stock) || 0}
        </p>

        <p>
          <b>Description :</b>
          ${securiserTexte(p.description || "Aucune description")}
        </p>

      </div>

    `;

  }).join("");
}

// ================================================
// 13. AJOUTER UN PRODUIT
// ================================================

async function ajouterProduit() {

  const token = sessionStorage.getItem("tokenABLAVI");

  if (!token) {
    alert("Votre session a expiré. Veuillez vous reconnecter.");
    deconnexion();
    return;
  }

  const nom = document.getElementById("new-nom").value.trim();

  const prixTexte = document.getElementById("new-prix").value;

  const ancienPrixTexte = document.getElementById(
    "new-ancien-prix"
  ).value;

  const categorie = document.getElementById("new-cat").value;

  const stockTexte = document.getElementById("new-stock").value;

  const image = document.getElementById("new-image").value.trim();

  const description = document.getElementById(
    "new-description"
  ).value.trim();

  const prix = Number(prixTexte);

  const ancienPrix = ancienPrixTexte === ""
    ? 0
    : Number(ancienPrixTexte);

  const stock = Number(stockTexte);

  if (!nom) {
    alert("Veuillez saisir le nom du produit.");
    return;
  }

  if (prixTexte === "" || !Number.isFinite(prix) || prix <= 0) {
    alert("Veuillez saisir un prix valide.");
    return;
  }

  if (
    ancienPrixTexte !== "" &&
    (
      !Number.isFinite(ancienPrix) ||
      ancienPrix < 0
    )
  ) {
    alert("Veuillez saisir un ancien prix valide.");
    return;
  }

  if (ancienPrix > 0 && ancienPrix <= prix) {
    alert("L'ancien prix doit être supérieur au prix actuel.");
    return;
  }

  if (
    stockTexte === "" ||
    !Number.isFinite(stock) ||
    stock < 0
  ) {
    alert("Veuillez saisir une quantité de stock valide.");
    return;
  }

  if (image) {
    const urlImage = lienImageSecurise(image);

    if (!urlImage) {
      alert("Le lien de l'image doit commencer par http:// ou https://.");
      return;
    }
  }

  const bouton = document.querySelector(".btn-ajouter-produit");

  if (bouton) {
    bouton.disabled = true;
    bouton.textContent = "Enregistrement...";
  }

  try {

    const resultat = await envoyerRequete({

      type: "ajoutProduit",

      token: token,

      nom: nom,

      prix: prix,

      ancienPrix: ancienPrix,

      image: image,

      categorie: categorie,

      stock: stock,

      description: description

    });

    if (!resultat.ok) {
      alert(resultat.error || "Impossible d'ajouter le produit.");
      return;
    }

    alert("Produit ajouté avec succès !");

    document.getElementById("new-nom").value = "";
    document.getElementById("new-prix").value = "";
    document.getElementById("new-ancien-prix").value = "";
    document.getElementById("new-cat").selectedIndex = 0;
    document.getElementById("new-stock").value = "10";
    document.getElementById("new-image").value = "";
    document.getElementById("new-description").value = "";

    await chargerTout();

  } catch (erreur) {

    console.error("Erreur lors de l'ajout :", erreur);

    alert(
      "Une erreur est survenue lors de l'ajout du produit. Vérifiez votre connexion."
    );

  } finally {

    if (bouton) {
      bouton.disabled = false;
      bouton.textContent = "＋ Ajouter le produit";
    }

  }
}

// ================================================
// 14. AFFICHAGE DES PROMOTIONS
// ================================================

function afficherPromos() {

  const zone = document.getElementById("liste-promos");

  if (zone) {
    zone.innerHTML = "<p>Aucune promotion enregistrée.</p>";
  }
}

// ================================================
// 15. NAVIGATION ENTRE LES ONGLETS
// ================================================

function montrerOnglet(nom, btn) {

  document.querySelectorAll(".onglet-btn").forEach(b => {
    b.classList.remove("actif");
  });

  if (btn) {
    btn.classList.add("actif");
  }

  [
    "dashboard",
    "stock",
    "commandes",
    "historique",
    "ajout",
    "promos"
  ].forEach(id => {

    const onglet = document.getElementById("onglet-" + id);

    if (onglet) {
      onglet.classList.add("onglet-cache");
    }

  });

  const selection = document.getElementById("onglet-" + nom);

  if (selection) {
    selection.classList.remove("onglet-cache");
  }
}
