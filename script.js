
// ================================================
// ABLAVI STORE - SCRIPT PRINCIPAL
// Connexion Google Sheets
// ================================================

const API = "https://script.google.com/macros/s/AKfycbyv3i73OJKj3F468a4BkvkYGqfTaxjdaPYD-Hy1DKWkUHwVoPsk5NX-MjrxJZ7zXb57/exec";
let tousProduits = [];
let produitsAffiches = [];
let panier = [];
let promoAppliquee = 0;
let quantites = {};
let commandeEnCours = false;

const PRODUITS_SECOURS = [];

console.log("ABLAVI STORE : script.js chargé");

// ================================================
// 1. CHARGEMENT DES PRODUITS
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

            // Référence commerciale réelle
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
// 2. AFFICHAGE DES PRODUITS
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
                src="${p.image}"
                alt="${p.nom}"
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
                ${p.nom}
            </h3>

            <p style="text-align:center;width:100%;margin:5px 0;">
                ${p.description}
            </p>

            <p style="text-align:center;width:100%;margin:5px 0;">
                <strong>${p.prix} F CFA</strong>
                ${p.ancienPrix ? `<s>${p.ancienPrix} F CFA</s>` : ""}
            </p>

            <p style="
                text-align:center;
                width:100%;
                margin:5px 0;
                font-size:12px;
                color:${stockRestant > 0 ? 'green' : 'red'};
            ">
                ${stockRestant > 0
                    ? 'Disponible : ' + stockRestant
                    : 'Rupture'}
            </p>

            <div style="
                display:flex;
                align-items:center;
                justify-content:center;
                gap:10px;
                margin:10px 0;
            ">

                <button onclick="changerQte('${p.id}', -1)"
                    style="
                        width:35px;
                        height:35px;
                        border-radius:50%;
                        border:1px solid #ff69b4;
                        background:#fff;
                        color:#ff69b4;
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

                <button onclick="changerQte('${p.id}', 1)"
                    ${qte >= stockRestant ? 'disabled' : ''}
                    style="
                        width:35px;
                        height:35px;
                        border-radius:50%;
                        border:none;
                        background:${qte >= stockRestant ? '#ccc' : '#ff69b4'};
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
                ${stockRestant <= 0 || qte <= 0 ? 'disabled' : ''}
                style="
                    width:100%;
                    padding:12px;
                    background:${stockRestant <= 0 || qte <= 0 ? '#ccc' : '#ff69b4'};
                    color:#fff;
                    border:none;
                    border-radius:8px;
                    font-weight:bold;
                    cursor:pointer;
                "
            >
                Ajouter au panier
            </button>

        </div>
        `;

    }).join("");
}

// ================================================
// 3. GESTION DES QUANTITÉS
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
// 4. FILTRAGE DES CATÉGORIES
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
// 5. RECHERCHE DES PRODUITS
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
// 6. AJOUTER AU PANIER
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
// 7. MISE À JOUR DU PANIER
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

    let livraison = 0;

    let reduction = promoAppliquee
        ? Math.round(sousTotal * promoAppliquee)
        : 0;

    let total = sousTotal - reduction;

    let contenu = document.getElementById("contenu-panier");

    if (contenu) {

        contenu.innerHTML = panier.length

            ? panier.map((p, i) => `
                <p style="text-align:center">
                    ${p.nom} x${p.qte} -
                    ${p.prix * p.qte} F CFA
                    <button onclick="retirerPanier(${i})">✕</button>
                </p>
            `).join("")

            : "<p style='text-align:center'>Ton panier est vide</p>";
    }

    let set = (id, val) => {

        let e = document.getElementById(id);

        if (e) e.textContent = val;

    };

    set("sous-total", sousTotal);
    set("frais-livraison", livraison);
    set("montant-reduction", reduction);
    set("total-panier", total);

    let ligne = document.getElementById("ligne-reduction");

    if (ligne) {
        ligne.style.display = reduction ? "block" : "none";
    }
}

// ================================================
// 8. RETIRER UN PRODUIT DU PANIER
// ================================================

function retirerPanier(i) {

    panier.splice(i, 1);

    mettreAJourPanier();

    afficherProduits();
}

// ================================================
// 9. AFFICHER LE PANIER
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
// 10. CONDITIONS DE PAIEMENT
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
// 11. CODE PROMOTIONNEL
// ================================================

function appliquerPromo() {

    let champCode = document.getElementById("code-promo");

    let msg = document.getElementById("message-promo");

    if (!champCode || !msg) return;

    let code = champCode.value.trim().toUpperCase();

    if (code === "ABLAVI10") {

        promoAppliquee = 0.10;

        msg.textContent = "Promo -10% appliquée !";

        msg.style.color = "green";

    } else {

        promoAppliquee = 0;

        msg.textContent = "Code invalide";

        msg.style.color = "red";
    }

    mettreAJourPanier();
}

// ================================================
// 12. VALIDATION DE LA COMMANDE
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

    // Vérification des stocks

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
                "Remplis ton nom, ton numéro et ta commune.";
        }

        return;
    }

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
        ) || 0;

        let idCmd = "ABL" + Date.now();

        // Références commerciales réelles des produits
        let numeroProduit = panier.map(p => {

            let reference = String(p.reference).trim();

            return reference + " x" + p.qte;

        }).join(", ");

        // Désignations des produits et quantités
        let produitsTxt = panier.map(p =>
            p.nom + " x" + p.qte
        ).join(", ");

        // Enregistrement dans Google Sheets uniquement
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

                total: total,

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

        // Confirmation au client

        if (messagePaiement) {

            messagePaiement.textContent =
                "Commande " + idCmd +
                " enregistrée avec succès ! Merci pour votre confiance.";

            messagePaiement.style.color = "green";
        }

        // Vider le panier uniquement après enregistrement réussi

        panier = [];

        promoAppliquee = 0;

        quantites = {};

        mettreAJourPanier();

        afficherProduits();

        // Réinitialiser le formulaire

        champNom.value = "";
        champTel.value = "";
        champCommune.value = "";
        champConditions.checked = false;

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

            btnPayer.textContent = "VALIDER LA COMMANDE";
        }
    }
}

// ================================================
// 13. LANCEMENT DU SITE
// ================================================

chargerProduits();
