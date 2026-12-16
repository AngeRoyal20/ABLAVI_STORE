
// ================================================
// ABLAVI STORE - SCRIPT PRINCIPAL
// Connexion Google Sheets
// ================================================

const API = "https://script.google.com/macros/s/AKfycbyv3i73OJKj3F468a4BkvkYGqfTaxjdaPYD-Hy1DKWkUHwVoPsk5NX-MjrxJZ7zXb57/exec";

let tousProduits = [];
let produitsAffiches = [];
let panier = [];
let promoAppliquee = null;
let quantites = {};
let commandeEnCours = false;

const PRODUITS_SECOURS = [];

console.log("ABLAVI STORE : script.js chargé");

// ================================================
// 1. OUTIL DE SÉCURITÉ POUR L'AFFICHAGE HTML
// ================================================

function echapperHTML(texte) {
    return String(texte ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ================================================
// 1.1. VALIDATION DU NUMÉRO DE TÉLÉPHONE
// ================================================

function normaliserTelephoneCI(numero) {

    let telephone = String(numero || "")
        .replace(/[\s\-()]/g, "");

    // Le client saisit uniquement les 10 chiffres
    if (!/^\d{10}$/.test(telephone)) {
        return null;
    }

    // On retourne uniquement les 10 chiffres.
    // Le préfixe +225 sera ajouté par Code.gs.
    return telephone;
}

// ================================================
// 2. CHARGEMENT DES PRODUITS
// ================================================

async function chargerProduits() {

    const zone = document.getElementById("liste-produits");

    if (zone) {
        zone.innerHTML = "<p style='text-align:center'>Chargement des produits...</p>";
    }

    try {

        const reponse = await fetch(API + "?t=" + Date.now(), {
            cache: "no-store"
        });

        if (!reponse.ok) {
            throw new Error("Erreur HTTP : " + reponse.status);
        }

        const data = await reponse.json();

        console.log("Données reçues :", data);

        let listeProduits = Array.isArray(data)
            ? data
            : data && Array.isArray(data.produits)
                ? data.produits
                : null;

        if (listeProduits === null) {
            throw new Error("Format des produits incorrect.");
        }

        tousProduits = listeProduits.map(p => ({

            id: p.id,

            reference: String(
                p.reference ||
                p["numero produit"] ||
                p.numeroProduit ||
                ""
            ).trim(),

            nom: p.nom || "",
            prix: Number(p.prix) || 0,
            ancienPrix: Number(p.ancienPrix) || 0,
            image: p.image || "",
            categorie: p.categorie || "",
            stock: Number(p.stock) || 0,
            description: p.description || ""

        }));

        produitsAffiches = tousProduits;

        console.log("Produits chargés :", tousProduits);

        afficherProduits();

    } catch (erreur) {

        console.error("Erreur de chargement :", erreur);

        tousProduits = PRODUITS_SECOURS;
        produitsAffiches = tousProduits;

        if (zone) {
            zone.innerHTML = `
                <p style="text-align:center;color:red;">
                    Impossible de charger les produits.
                    Vérifie ta connexion à Google Sheets.
                </p>
            `;
        }
    }
}

// ================================================
// 3. AFFICHAGE DES PRODUITS
// ================================================

function afficherProduits() {

    let zone = document.getElementById("liste-produits");

    if (!zone) return;

    if (!Array.isArray(produitsAffiches) || produitsAffiches.length === 0) {

        zone.innerHTML = `
            <p style="text-align:center;">
                Aucun produit pour le moment.
            </p>
        `;

        return;
    }

    zone.innerHTML = produitsAffiches.map(p => {

        let qte = quantites[p.id] || 0;

        let produitPanier = panier.find(
            x => String(x.id) === String(p.id)
        );

        let dejaDansPanier = produitPanier ? produitPanier.qte : 0;

        let stockRestant = Math.max(
            0,
            Number(p.stock) - dejaDansPanier
        );

        let stockTotal = Math.max(0, Number(p.stock) || 0);

        let epuise = stockTotal <= 0;

        return `
        <div class="carte-produit" style="
            text-align:center;
            display:flex;
            flex-direction:column;
            align-items:center;
            background:#fff;
            border-radius:15px;
            padding:10px;
            box-shadow:0 2px 8px rgba(0,0,0,0.08);
            overflow:hidden;
        ">

            <img
                src="${echapperHTML(p.image)}"
                alt="${echapperHTML(p.nom)}"
                onerror="this.src='https://via.placeholder.com/300x300?text=ABLAVI'"
                style="
                    width:100% !important;
                    height:220px !important;
                    object-fit:cover !important;
                    border-radius:12px;
                    display:block;
                "
            >

            <h3 style="
                text-align:center;
                width:100%;
                margin:8px 0 5px;
                font-size:16px;
            ">
                ${echapperHTML(p.nom)}
            </h3>

            <p style="text-align:center;width:100%;margin:5px 0;">
                ${echapperHTML(p.description)}
            </p>

            <p style="text-align:center;width:100%;margin:5px 0;">
                <strong>${p.prix} F CFA</strong>
                ${p.ancienPrix ? `<s>${p.ancienPrix} F CFA</s>` : ""}
            </p>

            <p style="
                text-align:center;
                width:100%;
                margin:5px 0;
                font-size:13px;
                font-weight:bold;
                color:${epuise ? 'red' : stockRestant > 0 ? 'green' : 'orange'};
            ">
                ${epuise
                    ? 'ÉPUISÉ'
                    : stockRestant > 0
                        ? 'Disponible : ' + stockRestant
                        : 'Stock réservé dans le panier'}
            </p>

            <div style="
                display:flex;
                align-items:center;
                justify-content:center;
                gap:10px;
                margin:10px 0;
            ">

                <button
                    onclick="changerQte('${p.id}', -1)"
                    ${epuise || qte <= 0 ? 'disabled' : ''}
                    style="
                        width:35px;
                        height:35px;
                        border-radius:50%;
                        border:1px solid #75415f;
                        background:${epuise || qte <= 0 ? '#eee' : '#fff'};
                        color:#75415f;
                        font-size:20px;
                        font-weight:bold;
                        cursor:pointer;
                    ">
                    -
                </button>

                <span id="qte-${p.id}" style="
                    font-size:18px;
                    font-weight:bold;
                    min-width:25px;
                    text-align:center;
                ">
                    ${qte}
                </span>

                <button
                    onclick="changerQte('${p.id}', 1)"
                    ${epuise || qte >= stockRestant ? 'disabled' : ''}
                    style="
                        width:35px;
                        height:35px;
                        border-radius:50%;
                        border:none;
                        background:${epuise || qte >= stockRestant ? '#ccc' : '#75415f'};
                        color:#fff;
                        font-size:20px;
                        font-weight:bold;
                        cursor:pointer;
                    ">
                    +
                </button>

            </div>

            <button
                onclick="ajouterPanier('${p.id}')"
                ${epuise || stockRestant <= 0 || qte <= 0 ? 'disabled' : ''}
                style="
                    width:100%;
                    padding:12px;
                    background:${epuise || stockRestant <= 0 || qte <= 0 ? '#ccc' : '#75415f'};
                    color:#fff;
                    border:none;
                    border-radius:8px;
                    font-weight:bold;
                    cursor:pointer;
                "
            >
                ${epuise ? 'ÉPUISÉ' : 'Ajouter au panier'}
            </button>

        </div>
        `;

    }).join("");
}

// ================================================
// 4. GESTION DES QUANTITÉS
// ================================================

function changerQte(id, delta) {

    let produit = tousProduits.find(
        p => String(p.id) === String(id)
    );

    if (!produit) return;

    let stockDisponible = Math.max(
        0,
        Number(produit.stock) || 0
    );

    if (stockDisponible <= 0) {
        alert("Ce produit est épuisé.");
        return;
    }

    let produitPanier = panier.find(
        p => String(p.id) === String(id)
    );

    let dejaDansPanier = produitPanier
        ? produitPanier.qte
        : 0;

    let actuelle = quantites[id] || 0;

    let maximum = Math.max(
        0,
        stockDisponible - dejaDansPanier
    );

    let nouvelle = actuelle + delta;

    if (nouvelle < 0) nouvelle = 0;

    if (nouvelle > maximum) {

        nouvelle = maximum;

        alert(
            "Stock insuffisant ! Il ne reste que " +
            maximum +
            " article(s) disponible(s)."
        );
    }

    quantites[id] = nouvelle;

    afficherProduits();
}

// ================================================
// 5. FILTRAGE DES CATÉGORIES
// ================================================

function filtrer(cat) {

    if (cat === "tout") {

        produitsAffiches = tousProduits;

    } else {

        produitsAffiches = tousProduits.filter(p =>
            (p.categorie || "").toLowerCase().includes(cat.toLowerCase())
        );
    }

    afficherProduits();
}

// ================================================
// 6. RECHERCHE DES PRODUITS
// ================================================

function rechercher() {

    let champ = document.getElementById("recherche");

    if (!champ) return;

    let mot = champ.value.toLowerCase();

    produitsAffiches = tousProduits.filter(p =>
        (p.nom + " " + (p.description || ""))
            .toLowerCase()
            .includes(mot)
    );

    afficherProduits();
}

// ================================================
// 7. AJOUTER AU PANIER
// ================================================

function ajouterPanier(id) {

    let p = tousProduits.find(
        x => String(x.id) === String(id)
    );

    if (!p) return;

    let qteChoisie = quantites[id] || 0;

    if (qteChoisie <= 0) {
        alert("Choisis d'abord la quantité avec +");
        return;
    }

    let exist = panier.find(
        x => String(x.id) === String(id)
    );

    let dejaDansPanier = exist ? exist.qte : 0;

    let stockDisponible = Math.max(
        0,
        Number(p.stock) || 0
    );

    if (dejaDansPanier + qteChoisie > stockDisponible) {

        alert(
            "Stock insuffisant ! Disponible : " +
            Math.max(0, stockDisponible - dejaDansPanier) +
            " article(s)."
        );

        quantites[id] = 0;

        afficherProduits();

        return;
    }

    if (exist) {
        exist.qte += qteChoisie;
    } else {
        panier.push({
            ...p,
            qte: qteChoisie
        });
    }

    quantites[id] = 0;

    mettreAJourPanier();

    afficherProduits();
}

// ================================================
// 8. MISE À JOUR DU PANIER
// ================================================

function mettreAJourPanier() {

    let elNb = document.getElementById("nb-panier");

    if (elNb) {
        elNb.textContent = panier.reduce(
            (a, b) => a + b.qte,
            0
        );
    }

    let sousTotal = panier.reduce(
        (a, b) => a + Number(b.prix) * b.qte,
        0
    );

    let reduction = 0;

    if (promoAppliquee) {

        if (promoAppliquee.type === "pourcent") {

            reduction = Math.round(
                sousTotal * promoAppliquee.valeur / 100
            );

        } else if (promoAppliquee.type === "montant") {

            reduction = Math.min(
                sousTotal,
                promoAppliquee.valeur
            );
        }
    }

    let total = Math.max(
        0,
        sousTotal - reduction
    );

    let contenu = document.getElementById("contenu-panier");

    if (contenu) {

        contenu.innerHTML = panier.length

            ? panier.map((p, i) => `
                <p style="text-align:center">
                    ${echapperHTML(p.nom)} x${p.qte} -
                    ${p.prix * p.qte} F CFA
                    <button onclick="retirerPanier(${i})">✕</button>
                </p>
            `).join("")

            : "<p style='text-align:center'>Ton panier est vide</p>";
    }

    let set = (id, val) => {

        let e = document.getElementById(id);

        if (e) {
            e.textContent = Number(val).toLocaleString("fr-FR");
        }
    };

    set("sous-total", sousTotal);
    set("montant-reduction", reduction);
    set("total-panier", total);

    let ligne = document.getElementById("ligne-reduction");

    if (ligne) {
        ligne.style.display = reduction ? "block" : "none";
    }
}

// ================================================
// 9. RETIRER UN PRODUIT DU PANIER
// ================================================

function retirerPanier(i) {

    panier.splice(i, 1);

    if (panier.length === 0) {

        promoAppliquee = null;

        const message = document.getElementById("message-promo");

        if (message) {
            message.textContent = "";
        }
    }

    mettreAJourPanier();

    afficherProduits();
}

// ================================================
// 10. AFFICHER LE PANIER
// ================================================

function afficherPanier() {

    let m = document.getElementById("panier-modal");

    if (!m) return;

    m.classList.remove("modal-cache");

    m.style.display = "flex";
    m.style.position = "fixed";
    m.style.top = "0";
    m.style.left = "0";
    m.style.width = "100%";
    m.style.height = "100%";
    m.style.zIndex = "99999";
    m.style.justifyContent = "center";
    m.style.alignItems = "flex-start";
    m.style.overflowY = "auto";

    window.scrollTo(0, 0);

    document.body.style.overflow = "hidden";

    let btnPayer = document.querySelector(
        'button[onclick*="payerCommande"]'
    );

    if (btnPayer) {
        btnPayer.textContent = "VALIDER";
        btnPayer.disabled = commandeEnCours;
    }

    mettreAJourPanier();
}

function fermerPanier() {

    let m = document.getElementById("panier-modal");

    if (!m) return;

    m.classList.add("modal-cache");

    m.style.display = "none";

    document.body.style.overflow = "";
}

// ================================================
// 11. CONDITIONS DE PAIEMENT
// ================================================

function voirConditions() {

    let c = document.getElementById("conditions-modal");

    if (!c) return;

    c.classList.remove("modal-cache");

    c.style.display = "flex";
    c.style.position = "fixed";
    c.style.top = "0";
    c.style.left = "0";
    c.style.zIndex = "100000";
}

function fermerConditions() {

    let c = document.getElementById("conditions-modal");

    if (!c) return;

    c.classList.add("modal-cache");

    c.style.display = "none";
}

// ================================================
// 12. CODE PROMOTIONNEL
// ================================================

async function appliquerPromo() {

    const champCode = document.getElementById("code-promo");
    const msg = document.getElementById("message-promo");

    if (!champCode || !msg) return;

    const code = champCode.value.trim().toUpperCase();

    if (!code) {
        msg.textContent = "Saisis un code promotionnel.";
        msg.style.color = "red";
        return;
    }

    if (panier.length === 0) {
        msg.textContent = "Ajoute d'abord un produit au panier.";
        msg.style.color = "red";
        return;
    }

    msg.textContent = "Vérification du code...";
    msg.style.color = "#666";

    try {

        const reponsePromo = await fetch(API, {

            method: "POST",

            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },

            body: JSON.stringify({
                type: "verifierPromo",
                code: code
            })
        });

        const resultat = await reponsePromo.json();

        if (!reponsePromo.ok || !resultat.ok) {
            throw new Error(
                resultat.error || "Impossible de vérifier ce code."
            );
        }

        promoAppliquee = resultat.promotion;

        let dateExpirationTexte = "";

        if (promoAppliquee.dateExpiration) {

            const morceaux = promoAppliquee.dateExpiration.split("-");

            if (morceaux.length === 3) {
                dateExpirationTexte =
                    morceaux[2] + "/" +
                    morceaux[1] + "/" +
                    morceaux[0];
            }
        }

        msg.textContent =
            promoAppliquee.type === "pourcent"
                ? "Code valide ! Réduction de " +
                  promoAppliquee.valeur + " % appliquée."
                : "Code valide ! Réduction de " +
                  Number(promoAppliquee.valeur).toLocaleString("fr-FR") +
                  " F CFA appliquée.";

        if (dateExpirationTexte) {
            msg.textContent +=
                " Valable jusqu'au " + dateExpirationTexte + " inclus.";
        }

        msg.style.color = "green";

        mettreAJourPanier();

    } catch (erreur) {

        promoAppliquee = null;

        msg.textContent = erreur.message || "Code invalide.";

        msg.style.color = "red";

        mettreAJourPanier();
    }
}

// ================================================
// 13. AFFICHER LA CONFIRMATION DE COMMANDE
// ================================================

function afficherConfirmationCommande(commande) {

    let ancienne = document.getElementById(
        "confirmation-commande"
    );

    if (ancienne) {
        ancienne.remove();
    }

    let articlesHTML = commande.articles.map(article => `
        <div style="
            display:flex;
            justify-content:space-between;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #eee;
            text-align:left;
        ">
            <div>
                <strong>${echapperHTML(article.nom)}</strong>
                <div style="font-size:13px;color:#666;">
                    Référence : ${echapperHTML(article.reference)}
                </div>
                <div style="font-size:13px;color:#666;">
                    Quantité : ${article.qte}
                </div>
            </div>

            <strong style="white-space:nowrap;">
                ${(Number(article.prix) * Number(article.qte)).toLocaleString("fr-FR")} F
            </strong>
        </div>
    `).join("");

    let dateCommande = commande.date
        ? new Date(commande.date)
        : new Date();

    let dateTexte = dateCommande.toLocaleString("fr-FR", {
        dateStyle: "long",
        timeStyle: "short"
    });

    let modal = document.createElement("div");

    modal.id = "confirmation-commande";

    modal.style.cssText = `
        position:fixed;
        inset:0;
        z-index:200000;
        background:rgba(0,0,0,0.65);
        display:flex;
        justify-content:center;
        align-items:flex-start;
        overflow-y:auto;
        padding:20px 10px;
        box-sizing:border-box;
    `;

    modal.innerHTML = `
        <div style="
            width:100%;
            max-width:520px;
            background:#fff;
            border-radius:18px;
            padding:25px;
            box-sizing:border-box;
            font-family:Arial,sans-serif;
            color:#333;
            margin:auto;
            box-shadow:0 5px 25px rgba(0,0,0,0.2);
        ">

            <div style="text-align:center;margin-bottom:20px;">

                <div style="
                    width:65px;
                    height:65px;
                    border-radius:50%;
                    background:#e8f8ee;
                    color:#219653;
                    font-size:38px;
                    line-height:65px;
                    margin:0 auto 12px;
                ">
                    ✓
                </div>

                <h2 style="
                    color:#75415f;
                    margin:0 0 8px;
                    font-size:24px;
                ">
                    COMMANDE VALIDÉE
                </h2>

                <p style="margin:0;color:#666;">
                    Merci pour votre confiance !
                </p>
            </div>

            <div style="
                background:#f8edf3;
                border:1px dashed #75415f;
                border-radius:12px;
                padding:15px;
                text-align:center;
                margin-bottom:20px;
            ">
                <div style="font-size:13px;color:#666;">
                    VOTRE NUMÉRO DE COMMANDE
                </div>

                <strong style="
                    display:block;
                    color:#75415f;
                    font-size:24px;
                    margin-top:7px;
                    word-break:break-all;
                ">
                    ${echapperHTML(commande.idCommande)}
                </strong>

                <p style="
                    font-size:12px;
                    color:#666;
                    margin:8px 0 0;
                ">
                    Conservez cet identifiant pour suivre votre commande.
                </p>
            </div>

            <h3 style="
                font-size:16px;
                border-bottom:1px solid #eee;
                padding-bottom:8px;
            ">
                Informations du client
            </h3>

            <p><strong>Nom :</strong> ${echapperHTML(commande.nomClient)}</p>
            <p><strong>Téléphone :</strong> ${echapperHTML(commande.telephone)}</p>
            <p><strong>Lieu de livraison :</strong> ${echapperHTML(commande.adresse)}</p>

            <h3 style="
                font-size:16px;
                border-bottom:1px solid #eee;
                padding-bottom:8px;
                margin-top:22px;
            ">
                Détail de la commande
            </h3>

            ${articlesHTML}

            <div style="
                margin-top:15px;
                padding-top:12px;
                border-top:2px solid #eee;
            ">
                <p style="
                    display:flex;
                    justify-content:space-between;
                    gap:10px;
                ">
                    <strong>Mode de paiement :</strong>
                    <span>${echapperHTML(commande.paiement)}</span>
                </p>

                ${Number(commande.reduction) > 0 ? `
                    <p style="
                        display:flex;
                        justify-content:space-between;
                        gap:10px;
                    ">
                        <strong>Sous-total :</strong>
                        <span>${Number(commande.sousTotal).toLocaleString("fr-FR")} F CFA</span>
                    </p>

                    <p style="
                        display:flex;
                        justify-content:space-between;
                        gap:10px;
                        color:green;
                    ">
                        <strong>Réduction (${echapperHTML(commande.codePromo)}) :</strong>
                        <span>- ${Number(commande.reduction).toLocaleString("fr-FR")} F CFA</span>
                    </p>
                ` : ""}

                <p style="
                    display:flex;
                    justify-content:space-between;
                    gap:10px;
                    font-size:19px;
                    color:#75415f;
                ">
                    <strong>TOTAL :</strong>
                    <strong>${Number(commande.total).toLocaleString("fr-FR")} F CFA</strong>
                </p>
            </div>

            <p style="
                font-size:12px;
                color:#777;
                text-align:center;
                margin-top:15px;
            ">
                Date de commande : ${echapperHTML(dateTexte)}
            </p>

            <div style="
                background:#f7f7f7;
                padding:12px;
                border-radius:8px;
                font-size:13px;
                text-align:center;
                margin-top:15px;
            ">
                Faites une capture d'écran de cette confirmation
                pour conserver les informations de votre commande.
            </div>

            <button
                onclick="fermerConfirmationCommande()"
                style="
                    width:100%;
                    margin-top:20px;
                    padding:14px;
                    background:#75415f;
                    color:white;
                    border:none;
                    border-radius:9px;
                    font-size:15px;
                    font-weight:bold;
                    cursor:pointer;
                "
            >
                FERMER
            </button>

        </div>
    `;

    document.body.appendChild(modal);

    document.body.style.overflow = "hidden";

    window.scrollTo(0, 0);
}

// ================================================
// 14. FERMER LA CONFIRMATION
// ================================================

function fermerConfirmationCommande() {

    let modal = document.getElementById(
        "confirmation-commande"
    );

    if (modal) {
        modal.remove();
    }

    document.body.style.overflow = "";
}

// ================================================
// 15. VALIDATION DE LA COMMANDE
// ================================================

async function payerCommande() {

    if (commandeEnCours) return;

    let messagePaiement = document.getElementById("message-paiement");

    if (panier.length === 0) {

        if (messagePaiement) {
            messagePaiement.textContent = "Ton panier est vide.";
        }

        return;
    }

    // Vérification des stocks connus par le navigateur

    for (let article of panier) {

        let produitActuel = tousProduits.find(
            p => String(p.id) === String(article.id)
        );

        if (!produitActuel || article.qte > Number(produitActuel.stock)) {

            alert(
                "Stock insuffisant pour : " +
                article.nom +
                ". Modifie ton panier."
            );

            return;
        }
    }

    // Vérification des références commerciales

    for (let article of panier) {

        if (!String(article.reference || "").trim()) {

            alert(
                "La référence commerciale du produit \"" +
                article.nom +
                "\" est manquante dans Google Sheets. " +
                "La commande ne peut pas être enregistrée."
            );

            return;
        }
    }

    let champNom = document.getElementById("client-nom");
    let champTel = document.getElementById("client-whatsapp");
    let champCommune = document.getElementById("client-commune");
    let champConditions = document.getElementById("accepter-conditions");

    if (!champNom || !champTel || !champCommune || !champConditions) {

        alert("Certains champs du formulaire sont introuvables.");

        return;
    }

    let nom = champNom.value.trim();
    let tel = champTel.value.trim();
    let commune = champCommune.value.trim();

    let paiement = document.querySelector(
        'input[name="paiement"]:checked'
    )?.value || "Orange Money";

    if (!nom || !tel || !commune) {

        if (messagePaiement) {
            messagePaiement.textContent =
                "Remplis ton nom, ton numéro et ton lieu de livraison.";
        }

        return;
    }

    // Vérification des 10 chiffres uniquement

    let telephoneNormalise = normaliserTelephoneCI(tel);

    if (!telephoneNormalise) {

        if (messagePaiement) {
            messagePaiement.textContent =
                "Numéro invalide. Saisis les 10 chiffres de ton numéro.";
            messagePaiement.style.color = "red";
        }

        alert("Saisis uniquement les 10 chiffres de ton numéro WhatsApp.");

        champTel.focus();

        return;
    }

    // On transmet uniquement les 10 chiffres à Code.gs.
    // Le préfixe +225 sera ajouté côté serveur.

    tel = telephoneNormalise;

    if (!champConditions.checked) {

        if (messagePaiement) {
            messagePaiement.textContent =
                "Tu dois accepter les conditions.";
        }

        return;
    }

    commandeEnCours = true;

    let btnPayer = document.querySelector(
        'button[onclick*="payerCommande"]'
    );

    if (btnPayer) {
        btnPayer.disabled = true;
        btnPayer.textContent = "ENREGISTREMENT...";
    }

    try {

        let total = Number(
            document.getElementById("total-panier")?.textContent
                .replace(/\s/g, "")
        ) || 0;

        let idCmd = "ABL" + Date.now();

        let numeroProduit = panier.map(p => {
            return String(p.reference).trim() + " x" + p.qte;
        }).join(", ");

        let produitsTxt = panier.map(p =>
            p.nom + " x" + p.qte
        ).join(", ");

        let articles = panier.map(p => ({
            id: String(p.id),
            reference: String(p.reference).trim(),
            nom: p.nom,
            prix: Number(p.prix),
            qte: Number(p.qte)
        }));

        const reponseCommande = await fetch(API, {

            method: "POST",

            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },

            body: JSON.stringify({

                type: "commande",

                idCommande: idCmd,

                nomClient: nom,

                numeroClient: tel,

                telephone: tel,

                numeroProduit: numeroProduit,

                produits: produitsTxt,

                articles: articles,

                total: total,

                codePromo: promoAppliquee
                    ? promoAppliquee.code
                    : "",

                paiement: paiement,

                adresse: commune
            })
        });

        const resultat = await reponseCommande.json();

        console.log("Réponse Google Sheets :", resultat);

        if (!reponseCommande.ok || !resultat.ok) {

            throw new Error(
                resultat.error || "L'enregistrement a échoué."
            );
        }

        let commandeConfirmee = {

            idCommande: resultat.idCommande || idCmd,

            nomClient: resultat.nomClient || nom,

            telephone: resultat.telephone || tel,

            adresse: resultat.adresse || commune,

            paiement: resultat.paiement || paiement,

            sousTotal: resultat.sousTotal ?? total,

            reduction: resultat.reduction ?? 0,

            codePromo: resultat.codePromo || "",

            total: resultat.total ?? total,

            date: resultat.date || new Date().toISOString(),

            articles: Array.isArray(resultat.articles)
                ? resultat.articles
                : articles
        };

        // Vider le panier après confirmation du serveur

        panier = [];

        promoAppliquee = null;

        quantites = {};

        const champCode = document.getElementById("code-promo");
        const messageCode = document.getElementById("message-promo");

        if (champCode) {
            champCode.value = "";
        }

        if (messageCode) {
            messageCode.textContent = "";
        }

        mettreAJourPanier();

        afficherProduits();

        fermerPanier();

        afficherConfirmationCommande(commandeConfirmee);

        champNom.value = "";
        champTel.value = "";
        champCommune.value = "";
        champConditions.checked = false;

        await chargerProduits();

    } catch (erreur) {

        console.error("Erreur d'enregistrement :", erreur);

        if (messagePaiement) {

            messagePaiement.textContent =
                "La commande n'a pas été enregistrée. Réessaie.";

            messagePaiement.style.color = "red";
        }

        alert(
            "Erreur : " + erreur.message
        );

    } finally {

        commandeEnCours = false;

        if (btnPayer) {

            btnPayer.disabled = false;

            btnPayer.textContent = "VALIDER";
        }
    }
}

// ================================================
// 16. LANCEMENT DU SITE
// ================================================

chargerProduits();
