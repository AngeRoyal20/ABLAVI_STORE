
// =========================================================
// ABLAVI STORE - ADMINISTRATION SUPABASE
// VERSION CORRIGÉE
// =========================================================


// =========================================================
// 1. CONFIGURATION SUPABASE
// =========================================================

const SUPABASE_URL = "https://icghxetfojzcgracksil.supabase.co";

const SUPABASE_KEY = "sb_publishable_Yd9PA2-SctiKrXtT345dNA_yF6ru2Gm";

const EMAIL_ADMIN = "angeroyal20@gmail.com";

// Adresse exacte de la page d'administration sur GitHub Pages
const URL_RECUPERATION =
    "https://angeroyal20.github.io/ABLAVI_STORE/admin.html";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


// =========================================================
// 2. VARIABLES
// =========================================================

let produits = [];
let commandes = [];
let historique = [];
let promotions = [];
let avis = [];

let sessionAdmin = null;
let recuperationEnCours = false;


// =========================================================
// 3. OUTILS GÉNÉRAUX
// =========================================================

function element(id) {
    return document.getElementById(id);
}

function afficherMessage(message) {
    alert(message);
}

function afficherErreur(message, erreur) {
    console.error(message, erreur);

    const detail = erreur?.message || "Erreur inconnue.";

    afficherMessage(message + "\n\nDétail : " + detail);
}

function echapperHTML(valeur) {
    return String(valeur ?? "").replace(/[&<>"']/g, caractere => {
        const correspondances = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return correspondances[caractere];
    });
}

function formaterPrix(prix) {
    return Number(prix || 0).toLocaleString("fr-FR") + " F";
}

function formaterDate(date) {
    if (!date) return "Non renseignée";

    return new Date(date).toLocaleDateString("fr-FR");
}

function formaterDateHeure(date) {
    if (!date) return "Non renseignée";

    return new Date(date).toLocaleString("fr-FR");
}

function afficherVide(texte) {
    return `<p class="zone-vide">${echapperHTML(texte)}</p>`;
}


// =========================================================
// 4. VÉRIFICATION ADMINISTRATEUR
// =========================================================

async function verifierAdministrateur(user) {

    const { data, error } = await db
        .from("administrateurs")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) throw error;

    if (!data) {
        throw new Error(
            "Ce compte ne possède pas les autorisations administrateur."
        );
    }

    return true;
}


// =========================================================
// 5. CONNEXION
// =========================================================

async function verifierMdp() {

    const champ = element("mdp");

    if (!champ || !champ.value.trim()) {
        afficherMessage("Saisis ton mot de passe.");
        return;
    }

    try {

        const { data, error } = await db.auth.signInWithPassword({
            email: EMAIL_ADMIN,
            password: champ.value
        });

        if (error) throw error;

        await verifierAdministrateur(data.user);

        sessionAdmin = data.session;

        champ.value = "";

        await ouvrirAdministration();

    } catch (erreur) {

        afficherErreur(
            "Connexion impossible.",
            erreur
        );

    }
}


// =========================================================
// 6. OUVERTURE DE L'ADMINISTRATION
// =========================================================

async function ouvrirAdministration() {

    // Ne jamais ouvrir le tableau de bord pendant
    // une procédure de récupération de mot de passe.

    if (recuperationEnCours) {
        afficherFormulaireNouveauMdp();
        return;
    }

    if (element("login")) {
        element("login").style.display = "none";
    }

    if (element("admin")) {
        element("admin").classList.remove("admin-cache");
    }

    await chargerTout();
}


// =========================================================
// 7. DÉCONNEXION
// =========================================================

async function deconnexion() {

    try {

        const { error } = await db.auth.signOut();

        if (error) throw error;

        sessionAdmin = null;

        window.location.reload();

    } catch (erreur) {

        afficherErreur("Déconnexion impossible.", erreur);

    }
}


// =========================================================
// 8. MOT DE PASSE OUBLIÉ
// =========================================================

async function motDePasseOublie() {

    const confirmation = confirm(
        "Envoyer un lien de récupération à " +
        EMAIL_ADMIN +
        " ?"
    );

    if (!confirmation) return;

    try {

        const { error } = await db.auth.resetPasswordForEmail(
            EMAIL_ADMIN,
            {
                redirectTo: URL_RECUPERATION
            }
        );

        if (error) throw error;

        afficherMessage(
            "Demande envoyée avec succès.\n\n" +
            "Un lien de récupération a été demandé pour :\n" +
            EMAIL_ADMIN +
            "\n\n" +
            "Consulte ta boîte Gmail et tes courriers indésirables."
        );

    } catch (erreur) {

        console.error("Erreur récupération du mot de passe :", erreur);

        afficherErreur(
            "Impossible d'envoyer le lien de récupération.",
            erreur
        );

    }
}


// =========================================================
// 9. AFFICHER LE FORMULAIRE DE NOUVEAU MOT DE PASSE
// =========================================================

function afficherFormulaireNouveauMdp() {

    recuperationEnCours = true;

    const formulaire = element("reset-password-form");

    if (!formulaire) {
        afficherMessage(
            "Le formulaire de nouveau mot de passe est introuvable dans admin.html."
        );
        return;
    }

    // Afficher le formulaire
    formulaire.style.display = "block";

    // Garder la zone de connexion visible
    if (element("login")) {
        element("login").style.display = "block";
    }

    // Masquer l'administration
    if (element("admin")) {
        element("admin").classList.add("admin-cache");
    }

    // Réinitialiser les champs
    if (element("nouveau-mdp")) {
        element("nouveau-mdp").value = "";
    }

    if (element("confirmer-mdp")) {
        element("confirmer-mdp").value = "";
    }

    // Faire défiler jusqu'au formulaire
    formulaire.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    console.log("Formulaire de récupération affiché.");
}


// =========================================================
// 10. MODIFIER LE MOT DE PASSE
// =========================================================

async function changerMotDePasse() {

    const champNouveau = element("nouveau-mdp");
    const champConfirmation = element("confirmer-mdp");

    if (!champNouveau || !champConfirmation) {
        afficherMessage(
            "Impossible de trouver les champs du nouveau mot de passe."
        );
        return;
    }

    const nouveau = champNouveau.value;
    const confirmation = champConfirmation.value;

    if (!nouveau || !confirmation) {
        afficherMessage(
            "Remplis les deux champs du mot de passe."
        );
        return;
    }

    if (nouveau.length < 8) {
        afficherMessage(
            "Le mot de passe doit contenir au moins 8 caractères."
        );
        return;
    }

    if (nouveau !== confirmation) {
        afficherMessage(
            "Les deux mots de passe ne correspondent pas."
        );
        return;
    }

    try {

        const { data, error } = await db.auth.updateUser({
            password: nouveau
        });

        if (error) throw error;

        afficherMessage(
            "Ton mot de passe a été modifié avec succès.\n\n" +
            "Tu peux maintenant te connecter avec ton nouveau mot de passe."
        );

        // Fermer la session après la modification
        await db.auth.signOut();

        sessionAdmin = null;
        recuperationEnCours = false;

        // Retourner à la page d'administration
        window.location.href = URL_RECUPERATION;

    } catch (erreur) {

        afficherErreur(
            "Impossible de modifier le mot de passe.",
            erreur
        );

    }
}


// =========================================================
// 11. VÉRIFIER LA SESSION AU DÉMARRAGE
// =========================================================

async function verifierSession() {

    try {

        // Si le lien contient un type=recovery,
        // afficher le formulaire de récupération.

        const fragment = window.location.hash;

        const parametresURL = new URLSearchParams(
            fragment.replace(/^#/, "")
        );

        const typeURL = parametresURL.get("type");

        if (typeURL === "recovery") {
            recuperationEnCours = true;
        }

        if (recuperationEnCours) {
            afficherFormulaireNouveauMdp();
            return;
        }

        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        const session = data.session;

        if (session) {

            const { data: userData, error: userError } =
                await db.auth.getUser();

            if (userError) throw userError;

            if (userData.user) {

                await verifierAdministrateur(userData.user);

                sessionAdmin = session;

                await ouvrirAdministration();

            }

        }

    } catch (erreur) {

        console.error(
            "Vérification de session :",
            erreur
        );

        await db.auth.signOut();

        if (element("login")) {
            element("login").style.display = "block";
        }

        if (element("admin")) {
            element("admin").classList.add("admin-cache");
        }

    }
}


// =========================================================
// 12. CHARGEMENT DE TOUTES LES DONNÉES
// =========================================================

async function chargerTout() {

    try {

        await Promise.all([
            chargerProduits(),
            chargerCommandes(),
            chargerHistorique(),
            chargerPromotions(),
            chargerAvis()
        ]);

        actualiserDashboard();

    } catch (erreur) {

        afficherErreur(
            "Erreur pendant le chargement des données.",
            erreur
        );

    }
}


// =========================================================
// 13. CHARGEMENT DES PRODUITS
// =========================================================

async function chargerProduits() {

    const { data, error } = await db
        .from("produits")
        .select("*")
        .order("date_creation", { ascending: false });

    if (error) throw error;

    produits = data || [];

    afficherProduits();
}


// =========================================================
// 14. AFFICHAGE DES PRODUITS
// =========================================================

function afficherProduits() {

    const html = produits.length
        ? `
        <div class="table-responsive">
        <table>
            <thead>
                <tr>
                    <th>Référence</th>
                    <th>Produit</th>
                    <th>Prix</th>
                    <th>Stock</th>
                    <th>État</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                ${produits.map(p => `
                    <tr>
                        <td>${echapperHTML(p.reference || "-")}</td>
                        <td>${echapperHTML(p.nom)}</td>
                        <td>${formaterPrix(p.prix)}</td>
                        <td>
                            <strong>${p.stock}</strong>
                        </td>
                        <td>
                            ${Number(p.stock) <= 0
                                ? '<span class="rouge">ÉPUISÉ</span>'
                                : "Disponible"}
                        </td>
                        <td>
                            <button
                                type="button"
                                onclick="modifierStock('${p.id}')"
                            >
                                Modifier le stock
                            </button>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
        </div>
        `
        : afficherVide("Aucun produit disponible.");

    if (element("liste-admin")) {
        element("liste-admin").innerHTML = html;
    }

    if (element("liste-mes-produits")) {
        element("liste-mes-produits").innerHTML = html;
    }
}


// =========================================================
// 15. MODIFICATION DU STOCK
// =========================================================

async function modifierStock(id) {

    const produit = produits.find(p => p.id === id);

    if (!produit) return;

    const saisie = prompt(
        "Stock actuel : " + produit.stock +
        "\n\nSaisis la nouvelle quantité :"
    );

    if (saisie === null) return;

    const nouveauStock = Number(saisie);

    if (
        !Number.isInteger(nouveauStock) ||
        nouveauStock < 0
    ) {
        afficherMessage(
            "Saisis une quantité entière supérieure ou égale à zéro."
        );
        return;
    }

    try {

        const { error } = await db
            .from("produits")
            .update({ stock: nouveauStock })
            .eq("id", id);

        if (error) throw error;

        afficherMessage("Stock modifié avec succès.");

        await chargerProduits();

        actualiserDashboard();

    } catch (erreur) {

        afficherErreur(
            "Impossible de modifier le stock.",
            erreur
        );

    }
}


// =========================================================
// 16. GÉNÉRATION AUTOMATIQUE DE RÉFÉRENCE
// =========================================================

function genererReference() {

    let reference;

    do {

        reference =
            "ABL-" +
            Math.random().toString(36).substring(2, 8).toUpperCase();

    } while (
        produits.some(p => p.reference === reference)
    );

    return reference;
}


// =========================================================
// 17. AJOUTER UN PRODUIT
// =========================================================

async function ajouterProduit() {

    const nom = element("new-nom").value.trim();

    const prix = Number(element("new-prix").value);

    const ancienPrixTexte =
        element("new-ancien-prix").value;

    const ancienPrix =
        ancienPrixTexte === ""
            ? null
            : Number(ancienPrixTexte);

    const categorie = element("new-cat").value;

    const stock = Number(element("new-stock").value);

    const image = element("new-image").value.trim();

    const description =
        element("new-description").value.trim();

    if (!nom || !prix || prix <= 0) {
        afficherMessage(
            "Vérifie le nom et le prix du produit."
        );
        return;
    }

    if (
        !Number.isInteger(stock) ||
        stock < 0
    ) {
        afficherMessage("Stock invalide.");
        return;
    }

    if (
        ancienPrix !== null &&
        (!Number.isFinite(ancienPrix) || ancienPrix < 0)
    ) {
        afficherMessage("Ancien prix invalide.");
        return;
    }

    if (
        ancienPrix !== null &&
        ancienPrix <= prix
    ) {
        afficherMessage(
            "L'ancien prix doit être supérieur au prix actuel."
        );
        return;
    }

    const reference = genererReference();

    try {

        const { error } = await db
            .from("produits")
            .insert({
                reference: reference,
                nom: nom,
                prix: prix,
                ancien_prix: ancienPrix,
                categorie: categorie,
                stock: stock,
                image: image || null,
                description: description || null,
                actif: true
            });

        if (error) throw error;

        afficherMessage(
            "Produit ajouté avec succès.\n\n" +
            "Référence : " + reference
        );

        element("new-nom").value = "";
        element("new-prix").value = "";
        element("new-ancien-prix").value = "";
        element("new-stock").value = "10";
        element("new-image").value = "";
        element("new-description").value = "";

        await chargerProduits();

        actualiserDashboard();

    } catch (erreur) {

        afficherErreur(
            "Impossible d'ajouter le produit.",
            erreur
        );

    }
}


// =========================================================
// 18. CHARGEMENT DES COMMANDES
// =========================================================

async function chargerCommandes() {

    const { data, error } = await db
        .from("commandes")
        .select(`
            *,
            details_commandes (
                id,
                reference_produit,
                nom_produit,
                prix_unitaire,
                quantite,
                sous_total
            )
        `)
        .order("date_creation", { ascending: false });

    if (error) throw error;

    commandes = data || [];

    afficherCommandes();
}


// =========================================================
// 19. AFFICHAGE DES COMMANDES
// =========================================================

function afficherCommandes() {

    const compteur = commandes.length;

    if (element("nb-commandes")) {
        element("nb-commandes").textContent = compteur;
    }

    if (element("nb-commandes-section")) {
        element("nb-commandes-section").textContent =
            compteur + (compteur > 1 ? " commandes" : " commande");
    }

    if (!element("liste-commandes")) return;

    if (!commandes.length) {
        element("liste-commandes").innerHTML =
            afficherVide("Aucune commande pour le moment.");
        return;
    }

    element("liste-commandes").innerHTML =
        commandes.map(c => `

            <div class="commande-card">

                <h3>
                    Commande ${echapperHTML(c.numero_commande)}
                </h3>

                <p>
                    <strong>Cliente :</strong>
                    ${echapperHTML(c.nom_client)}
                </p>

                <p>
                    <strong>Téléphone :</strong>
                    ${echapperHTML(c.telephone_client)}
                </p>

                <p>
                    <strong>Date :</strong>
                    ${formaterDateHeure(c.date_creation)}
                </p>

                <p>
                    <strong>Paiement :</strong>
                    ${echapperHTML(c.paiement)}
                </p>

                <p>
                    <strong>Total :</strong>
                    ${formaterPrix(c.total)}
                </p>

                <p>
                    <strong>Statut :</strong>
                    ${echapperHTML(c.statut)}
                </p>

                <h4>Articles commandés</h4>

                <ul>
                    ${(c.details_commandes || []).map(d => `
                        <li>
                            ${echapperHTML(d.nom_produit)}
                            × ${d.quantite}
                            — ${formaterPrix(d.sous_total)}
                        </li>
                    `).join("")}
                </ul>

                <label>
                    Modifier le statut :
                </label>

                <select
                    onchange="changerStatutCommande('${c.id}', this.value)"
                >
                    <option value="En attente"
                        ${c.statut === "En attente" ? "selected" : ""}>
                        En attente
                    </option>

                    <option value="En préparation"
                        ${c.statut === "En préparation" ? "selected" : ""}>
                        En préparation
                    </option>

                    <option value="Livrée"
                        ${c.statut === "Livrée" ? "selected" : ""}>
                        Livrée
                    </option>

                    <option value="Annulée"
                        ${c.statut === "Annulée" ? "selected" : ""}>
                        Annulée
                    </option>
                </select>

            </div>

        `).join("");
}


// =========================================================
// 20. MODIFICATION DU STATUT D'UNE COMMANDE
// =========================================================

async function changerStatutCommande(id, statut) {

    if (statut === "Livrée") {

        afficherMessage(
            "L'archivage automatique des commandes livrées " +
            "nécessite une fonction SQL sécurisée.\n\n" +
            "Cette fonction sera ajoutée avant d'activer cette opération."
        );

        await chargerCommandes();

        return;
    }

    const confirmation = confirm(
        "Modifier le statut de cette commande ?"
    );

    if (!confirmation) {
        await chargerCommandes();
        return;
    }

    try {

        const { error } = await db
            .from("commandes")
            .update({ statut: statut })
            .eq("id", id);

        if (error) throw error;

        afficherMessage("Statut modifié avec succès.");

        await chargerCommandes();

        actualiserDashboard();

    } catch (erreur) {

        afficherErreur(
            "Impossible de modifier le statut.",
            erreur
        );

        await chargerCommandes();

    }
}


// =========================================================
// 21. CHARGEMENT DE L'HISTORIQUE
// =========================================================

async function chargerHistorique() {

    const { data, error } = await db
        .from("historique_commandes")
        .select("*")
        .order("date_archivage", { ascending: false });

    if (error) throw error;

    historique = data || [];

    afficherHistorique();
}


// =========================================================
// 22. AFFICHAGE DE L'HISTORIQUE
// =========================================================

function afficherHistorique() {

    const compteur = historique.length;

    if (element("nb-historique")) {
        element("nb-historique").textContent = compteur;
    }

    if (element("nb-historique-section")) {
        element("nb-historique-section").textContent =
            compteur + " commande(s) livrée(s)";
    }

    if (!element("liste-historique")) return;

    if (!historique.length) {
        element("liste-historique").innerHTML =
            afficherVide("Aucune commande archivée.");
        return;
    }

    element("liste-historique").innerHTML =
        historique.map(h => `

            <div class="commande-card">

                <h3>
                    ${echapperHTML(h.numero_commande)}
                </h3>

                <p>
                    <strong>Cliente :</strong>
                    ${echapperHTML(h.nom_client)}
                </p>

                <p>
                    <strong>Téléphone :</strong>
                    ${echapperHTML(h.telephone_client || "-")}
                </p>

                <p>
                    <strong>Total :</strong>
                    ${formaterPrix(h.total)}
                </p>

                <p>
                    <strong>Paiement :</strong>
                    ${echapperHTML(h.paiement || "-")}
                </p>

                <p>
                    <strong>Date de commande :</strong>
                    ${formaterDate(h.date_commande)}
                </p>

                <p>
                    <strong>Date d'archivage :</strong>
                    ${formaterDateHeure(h.date_archivage)}
                </p>

                <p>
                    <strong>Statut :</strong>
                    ${echapperHTML(h.statut)}
                </p>

            </div>

        `).join("");
}


// =========================================================
// 23. CHARGEMENT DES PROMOTIONS
// =========================================================

async function chargerPromotions() {

    const { data, error } = await db
        .from("promotions")
        .select("*")
        .order("date_creation", { ascending: false });

    if (error) throw error;

    promotions = data || [];

    afficherPromotions();
}


// =========================================================
// 24. AFFICHAGE DES PROMOTIONS
// =========================================================

function afficherPromotions() {

    if (!element("liste-promos")) return;

    if (!promotions.length) {
        element("liste-promos").innerHTML =
            afficherVide("Aucune promotion créée.");
        return;
    }

    element("liste-promos").innerHTML =
        promotions.map(p => {

            const expiree =
                p.date_expiration <
                new Date().toISOString().slice(0, 10);

            return `

                <div class="commande-card">

                    <h3>${echapperHTML(p.code)}</h3>

                    <p>
                        <strong>Type :</strong>
                        ${p.type === "pourcent"
                            ? "Pourcentage"
                            : "Montant fixe"}
                    </p>

                    <p>
                        <strong>Valeur :</strong>
                        ${p.valeur}
                        ${p.type === "pourcent" ? "%" : " F CFA"}
                    </p>

                    <p>
                        <strong>Expiration :</strong>
                        ${formaterDate(p.date_expiration)}
                    </p>

                    <p>
                        <strong>État :</strong>
                        ${!p.actif
                            ? "Désactivée"
                            : expiree
                                ? "Expirée"
                                : "Active"}
                    </p>

                    <button
                        type="button"
                        onclick="changerEtatPromo('${p.id}', ${!p.actif})"
                    >
                        ${p.actif ? "Désactiver" : "Activer"}
                    </button>

                </div>

            `;

        }).join("");
}


// =========================================================
// 25. CRÉATION D'UNE PROMOTION
// =========================================================

async function creerPromo() {

    const code = element("promo-code").value
        .trim()
        .toUpperCase();

    const type = element("promo-type").value;

    const valeur = Number(element("promo-valeur").value);

    const expiration = element("promo-expiration").value;

    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
        afficherMessage(
            "Le code doit contenir entre 3 et 30 caractères : " +
            "lettres, chiffres, tirets ou tirets bas."
        );
        return;
    }

    if (!["pourcent", "montant"].includes(type)) {
        afficherMessage("Type de promotion invalide.");
        return;
    }

    if (!Number.isFinite(valeur) || valeur <= 0) {
        afficherMessage("Valeur de réduction invalide.");
        return;
    }

    if (type === "pourcent" && valeur > 100) {
        afficherMessage(
            "Une réduction en pourcentage ne peut pas dépasser 100 %."
        );
        return;
    }

    const aujourdHui = new Date().toISOString().slice(0, 10);

    if (!expiration || expiration < aujourdHui) {
        afficherMessage(
            "La date d'expiration doit être aujourd'hui ou une date future."
        );
        return;
    }

    try {

        const { error } = await db
            .from("promotions")
            .insert({
                code: code,
                type: type,
                valeur: valeur,
                date_expiration: expiration,
                actif: true
            });

        if (error) throw error;

        afficherMessage(
            "Promotion créée avec succès."
        );

        element("promo-code").value = "";
        element("promo-valeur").value = "";
        element("promo-expiration").value = "";

        await chargerPromotions();

    } catch (erreur) {

        afficherErreur(
            "Impossible de créer la promotion.",
            erreur
        );

    }
}


// =========================================================
// 26. ACTIVER / DÉSACTIVER UNE PROMOTION
// =========================================================

async function changerEtatPromo(id, actif) {

    try {

        const { error } = await db
            .from("promotions")
            .update({ actif: actif })
            .eq("id", id);

        if (error) throw error;

        afficherMessage(
            actif
                ? "Promotion activée."
                : "Promotion désactivée."
        );

        await chargerPromotions();

    } catch (erreur) {

        afficherErreur(
            "Impossible de modifier cette promotion.",
            erreur
        );

    }
}


// =========================================================
// 27. CHARGEMENT DES AVIS
// =========================================================

async function chargerAvis() {

    const { data, error } = await db
        .from("avis")
        .select("*")
        .order("date_creation", { ascending: false });

    if (error) throw error;

    avis = data || [];

    afficherAvis();
}


// =========================================================
// 28. AFFICHAGE DES AVIS
// =========================================================

function afficherAvis() {

    const enAttente = avis.filter(
        a => a.statut === "En attente"
    ).length;

    if (element("nb-avis")) {
        element("nb-avis").textContent = enAttente;
    }

    if (element("nb-avis-section")) {
        element("nb-avis-section").textContent =
            avis.length + " avis";
    }

    if (!element("liste-avis")) return;

    if (!avis.length) {
        element("liste-avis").innerHTML =
            afficherVide("Aucun avis reçu.");
        return;
    }

    element("liste-avis").innerHTML =
        avis.map(a => `

            <div class="commande-card">

                <h3>${echapperHTML(a.nom)}</h3>

                <p>
                    <strong>Produit :</strong>
                    ${echapperHTML(a.nom_produit || "Produit supprimé")}
                </p>

                <p>
                    <strong>Note :</strong>
                    ${"⭐".repeat(a.note)}
                </p>

                <p>
                    <strong>Message :</strong>
                    ${echapperHTML(a.message)}
                </p>

                <p>
                    <strong>Date :</strong>
                    ${formaterDateHeure(a.date_creation)}
                </p>

                <p>
                    <strong>Statut :</strong>
                    ${echapperHTML(a.statut)}
                </p>

                <button
                    type="button"
                    onclick="modifierStatutAvis('${a.id}', 'Publié')"
                >
                    Publier
                </button>

                <button
                    type="button"
                    onclick="modifierStatutAvis('${a.id}', 'Refusé')"
                >
                    Refuser
                </button>

                <button
                    type="button"
                    onclick="modifierStatutAvis('${a.id}', 'En attente')"
                >
                    En attente
                </button>

            </div>

        `).join("");
}


// =========================================================
// 29. MODÉRATION DES AVIS
// =========================================================

async function modifierStatutAvis(id, statut) {

    const confirmation = confirm(
        "Modifier le statut de cet avis ?"
    );

    if (!confirmation) return;

    try {

        const { data, error } = await db.rpc(
            "modifier_statut_avis",
            {
                p_avis_id: id,
                p_statut: statut
            }
        );

        if (error) throw error;

        if (data && data.succes === false) {
            throw new Error(data.message);
        }

        afficherMessage(
            "Statut de l'avis modifié avec succès."
        );

        await chargerAvis();

    } catch (erreur) {

        afficherErreur(
            "Impossible de modifier cet avis.",
            erreur
        );

    }
}


// =========================================================
// 30. TABLEAU DE BORD
// =========================================================

function actualiserDashboard() {

    const totalVentes = historique.reduce(
        (total, commande) =>
            total + Number(commande.total || 0),
        0
    );

    const commandesEnCours = commandes.filter(
        c => !["Livrée", "Annulée"].includes(c.statut)
    ).length;

    const produitsActifs = produits.filter(
        p => p.actif === true
    );

    const produitsEpuises = produitsActifs.filter(
        p => Number(p.stock) <= 0
    ).length;

    if (element("dash-ventes")) {
        element("dash-ventes").textContent =
            formaterPrix(totalVentes);
    }

    if (element("dash-commandes")) {
        element("dash-commandes").textContent =
            commandesEnCours;
    }

    if (element("dash-produits")) {
        element("dash-produits").textContent =
            produitsActifs.length;
    }

    if (element("dash-epuises")) {
        element("dash-epuises").textContent =
            produitsEpuises;
    }

    afficherTopProduit();

    afficherDernieresCommandes();
}


// =========================================================
// 31. PRODUIT LE PLUS VENDU
// =========================================================

function afficherTopProduit() {

    const ventes = {};

    const toutesLesDetails = [];

    commandes.forEach(c => {
        toutesLesDetails.push(
            ...(c.details_commandes || [])
        );
    });

    historique.forEach(h => {

        if (Array.isArray(h.details)) {
            toutesLesDetails.push(...h.details);
        }

    });

    toutesLesDetails.forEach(d => {

        const nom = d.nom_produit || d.nom || "Produit";

        ventes[nom] =
            (ventes[nom] || 0) + Number(d.quantite || 0);

    });

    const classement = Object.entries(ventes)
        .sort((a, b) => b[1] - a[1]);

    if (!element("top-produit")) return;

    if (!classement.length) {

        element("top-produit").innerHTML =
            afficherVide("Aucune vente enregistrée.");

        return;
    }

    element("top-produit").innerHTML = `
        <h3>${echapperHTML(classement[0][0])}</h3>
        <p>${classement[0][1]} article(s) vendu(s)</p>
    `;
}


// =========================================================
// 32. DERNIÈRES COMMANDES
// =========================================================

function afficherDernieresCommandes() {

    if (!element("dernieres-commandes")) return;

    const dernieres = commandes.slice(0, 5);

    if (!dernieres.length) {

        element("dernieres-commandes").innerHTML =
            afficherVide("Aucune commande récente.");

        return;
    }

    element("dernieres-commandes").innerHTML =
        dernieres.map(c => `

            <div class="commande-resume">

                <strong>
                    ${echapperHTML(c.numero_commande)}
                </strong>

                <p>
                    ${echapperHTML(c.nom_client)}
                </p>

                <p>
                    ${formaterPrix(c.total)}
                </p>

                <span>
                    ${echapperHTML(c.statut)}
                </span>

            </div>

        `).join("");
}


// =========================================================
// 33. NAVIGATION ENTRE LES ONGLETS
// =========================================================

function montrerOnglet(nom, bouton) {

    document.querySelectorAll(".section-admin").forEach(section => {
        section.classList.add("onglet-cache");
    });

    document.querySelectorAll(".onglet-btn").forEach(btn => {
        btn.classList.remove("actif");
    });

    const section = element("onglet-" + nom);

    if (section) {
        section.classList.remove("onglet-cache");
    }

    if (bouton) {
        bouton.classList.add("actif");
    }

}


// =========================================================
// 34. ÉCOUTE DES ÉVÉNEMENTS SUPABASE
// =========================================================

db.auth.onAuthStateChange((event, session) => {

    console.log("Événement Supabase :", event);

    if (event === "PASSWORD_RECOVERY") {

        recuperationEnCours = true;

        // Ne pas effectuer d'opérations Supabase directement
        // dans le callback d'authentification.

        setTimeout(() => {
            afficherFormulaireNouveauMdp();
        }, 100);

    }

});


// =========================================================
// 35. INITIALISATION
// =========================================================

document.addEventListener("DOMContentLoaded", () => {

    const boutonOublie = element(
        "btn-mot-de-passe-oublie"
    );

    if (boutonOublie) {

        boutonOublie.addEventListener(
            "click",
            motDePasseOublie
        );

    }

    verifierSession();

});


// =========================================================
// 36. FONCTIONS ACCESSIBLES DEPUIS LE HTML
// =========================================================

window.verifierMdp = verifierMdp;
window.deconnexion = deconnexion;
window.motDePasseOublie = motDePasseOublie;
window.changerMotDePasse = changerMotDePasse;

window.ajouterProduit = ajouterProduit;
window.modifierStock = modifierStock;

window.creerPromo = creerPromo;
window.changerEtatPromo = changerEtatPromo;

window.changerStatutCommande = changerStatutCommande;
window.modifierStatutAvis = modifierStatutAvis;

window.montrerOnglet = montrerOnglet;
