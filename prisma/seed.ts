import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seed de la base de données ESSE...");

  // ─── Catégories ─────────────────────────────────────────────────────────
  const categories = [
    { slug: "plomberie", name: "Plomberie", icon: "Wrench", description: "Plombiers professionnels", sort_order: 1 },
    { slug: "electricite", name: "Électricité", icon: "Zap", description: "Électriciens qualifiés", sort_order: 2 },
    { slug: "menuiserie", name: "Menuiserie", icon: "Hammer", description: "Menuisiers et ébénistes", sort_order: 3 },
    { slug: "maconnerie", name: "Maçonnerie", icon: "Brick", description: "Maçons et carreleurs", sort_order: 4 },
    { slug: "peinture", name: "Peinture", icon: "Paintbrush", description: "Peintres en bâtiment", sort_order: 5 },
    { slug: "couture", name: "Couture", icon: "Scissors", description: "Couturières et tailleurs", sort_order: 6 },
    { slug: "coiffure", name: "Coiffure", icon: "Sparkles", description: "Coiffeurs et coiffeuses", sort_order: 7 },
    { slug: "mecanique", name: "Mécanique", icon: "Car", description: "Mécaniciens auto et moto", sort_order: 8 },
    { slug: "informatique", name: "Informatique", icon: "Monitor", description: "Réparateurs et développeurs", sort_order: 9 },
    { slug: "autre", name: "Autre", icon: "MoreHorizontal", description: "Autres métiers artisanaux", sort_order: 99 },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  console.log(`  ✅ ${categories.length} catégories créées`);

  // ─── Articles de blog ──────────────────────────────────────────────────
  const blogPosts = [
    {
      slug: "bienvenue-sur-esse",
      title: "Bienvenue sur ESSE – La plateforme des artisans du Bénin",
      excerpt: "Découvrez comment ESSE connecte les clients aux meilleurs artisans locaux.",
      content: `
# Bienvenue sur ESSE

ESSE est la première plateforme numérique dédiée aux artisans du Bénin. Notre mission est de faciliter la mise en relation entre les clients et les professionnels qualifiés de l'artisanat.

## Comment ça marche ?

1. **Recherchez** un artisan par catégorie, ville ou compétence
2. **Consultez** son profil, ses réalisations et ses avis
3. **Réservez** en quelques clics avec choix de date et heure
4. **Payez** en toute sécurité via Mobile Money ou carte bancaire
5. **Évaluez** la prestation pour aider la communauté

## Pourquoi ESSE ?

- ✅ Artisans vérifiés et certifiés
- 💰 Paiement sécurisé avec système d'escrow
- 📱 Plateforme accessible partout
- ⭐ Système de notation transparent
      `.trim(),
      author_name: "Équipe ESSE",
      published: true,
    },
    {
      slug: "comment-devenir-artisan-esse",
      title: "Comment devenir artisan sur ESSE ?",
      excerpt: "Guide complet pour créer votre profil professionnel et commencer à recevoir des clients.",
      content: `
# Devenir artisan sur ESSE

## Étape 1 : Créez votre compte

Inscrivez-vous avec votre email ou numéro de téléphone en choisissant le profil "Artisan".

## Étape 2 : Vérification KYC

Soumettez vos documents d'identité pour obtenir le badge vérifié ✅. Cela augmente la confiance des clients.

## Étape 3 : Complétez votre profil

- Ajoutez vos services et tarifs
- Uploadez des photos de vos réalisations
- Définissez vos horaires de disponibilité
- Rédigez une bio attractive

## Étape 4 : Recevez vos premiers clients !

Les clients peuvent vous trouver par recherche, catégorie ou localisation. Répondez rapidement aux demandes pour maintenir une bonne réputation.
      `.trim(),
      author_name: "Équipe ESSE",
      published: true,
    },
  ];

  for (const post of blogPosts) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {},
      create: post,
    });
  }
  console.log(`  ✅ ${blogPosts.length} articles de blog créés`);

  // ─── Paramètres plateforme ─────────────────────────────────────────────
  const settings = [
    { key: "email_notifications", value: true },
    { key: "maintenance_mode", value: false },
    { key: "allow_registrations", value: true },
    { key: "payments_enabled", value: true },
    { key: "reviews_enabled", value: true },
  ];

  for (const s of settings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: {},
      create: { key: s.key, value: s.value },
    });
  }
  console.log(`  ✅ ${settings.length} paramètres plateforme configurés`);

  console.log("\n🎉 Seed terminé avec succès !");
}

main()
  .catch((e) => {
    console.error("❌ Erreur de seed :", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
