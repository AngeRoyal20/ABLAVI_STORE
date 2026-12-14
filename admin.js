
const API = "https://script.google.com/macros/s/AKfycbxP4OEqaDTnl__uRGkhABDKdbL7In6FpFrZpP-wkJi1ltLQAbi1GzV1k58LJ0HTcM/exec";

let produits = [];
let commandes = [];
let historique = [];

// ================================================

// COMMUNICATION AVEC GOOGLE APPS SCRIPT
// ================================================

async function envoyerRequete(donnees) {
  const reponseServeur = await fetch(API, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(donnees)
  });

  return await reponseServeur.json();
}

// ================================================
// 1. CONNEXION ADMINISTRATEUR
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

    // Le jeton est conservé uniquement pendant la session.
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
// 2. DÉCONNEXION
// ================================================

function deconnexion() {
  sessionStorage.removeItem("tokenABLAVI");

  produits = [];
  commandes = [];
  historique = [];

  document.getElementById("admin").classList.add("admin-cache");
  document.getElementById("login").style.display = "block";

  const champ = document.getElementById("mdp");
  if (champ) champ.value = "";
}

// ================================================
// 3. CHARGEMENT DES DONNÉES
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
      alert(data.error || "Session invalide.");
      deconnexion();
      return;
    }

    produits = data.produits || [];
    commandes = data.commandes || [];
    historique = data.historique || [];

    console.log("Produits :", produits);
    console.log("Commandes :", commandes);
    console.log("Historique :", historique);

    afficherDashboard();
    afficherCommandes();
    afficherPromos();

  } catch (erreur) {
    console.error("Erreur de chargement :", erreur);
    alert("Erreur lors du chargement des données.");
  }
}

// ================================================
// 4. TABLEAU DE BORD
// ================================================

function afficherDashboard() {
  const epuises = produits.filter(
    p => Number(p.stock) <= 0
  ).length;

  const toutesCommandes = [...commandes, ...historique];

  const totalVentes = toutesCommandes.reduce(
    (total, commande) => total + (Number(commande.total) || 0),
    0
  );

  const set = (id, valeur) => {
    const element = document.getElementById(id);
    if (element) element.textContent = valeur;
  };

  set("dash-ventes", totalVentes.toLocaleString("fr-FR") + " F");
  set("dash-commandes", commandes.length);
  set("dash-produits", produits.length);
  set("dash-epuises", epuises);
  set("nb-commandes", commandes.length);

  const zone = document.getElementById("dernieres-commandes");

  if (zone) {
    zone.innerHTML = commandes.length
      ? commandes.slice(-3).reverse().map(c => `
          <p>
            ${securiserTexte(c.idCommande)} -
            ${securiserTexte(c.nomClient)} -
            ${Number(c.total || 0).toLocaleString("fr-FR")} F
          </p>
        `).join("")
      : "Aucune commande";
  }
}

// ================================================
// 5. AFFICHAGE DES COMMANDES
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
      - ${securiserTexte(c.nomClient)}
      <br>

      Téléphone : ${securiserTexte(c.telephone || "Non renseigné")}
      <br>

      Produits : ${securiserTexte(c.produits)}
      <br>

      Total : <b>${Number(c.total || 0).toLocaleString("fr-FR")} F</b>
      <br>

      Paiement : ${securiserTexte(c.paiement)}
      <br>

      Livraison : ${securiserTexte(c.adresse)}
      <br>

      Statut : ${securiserTexte(c.statut)}
    </div>
  `).join("");
}

// ================================================
// 6. AFFICHAGE DES PROMOTIONS
// ================================================

function afficherPromos() {
  const zone = document.getElementById("liste-promos");

  if (zone) {
    zone.innerHTML = "<p>Aucune promo.</p>";
  }
}

// ================================================
// 7. NAVIGATION ENTRE LES ONGLETS
// ================================================

function montrerOnglet(nom, btn) {
  document.querySelectorAll(".onglet-btn").forEach(b => {
    b.classList.remove("actif");
  });

  if (btn) btn.classList.add("actif");

  ["dashboard", "commandes", "promos"].forEach(id => {
    const onglet = document.getElementById("onglet-" + id);
    if (onglet) onglet.classList.add("onglet-cache");
  });

  const selection = document.getElementById("onglet-" + nom);

  if (selection) {
    selection.classList.remove("onglet-cache");
  }
}

// ================================================
// 8. PROTECTION DE L'AFFICHAGE DES TEXTES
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
