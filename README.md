# ESSE Platform — Backend API

API REST pour la plateforme ESSE, connectant clients et artisans au Bénin.

## Stack Technique

| Technologie | Rôle |
|-------------|------|
| **Express.js** + TypeScript | Framework API |
| **Prisma** | ORM (schema-first, migrations auto) |
| **Neon** | Base de données PostgreSQL serverless |
| **Firebase Admin** | Authentification (vérification JWT) |
| **Zod** | Validation des requêtes |
| **Pino** | Logging JSON structuré |

## Installation

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer l'environnement
cp .env.example .env
# Remplir les variables dans .env

# 3. Générer le client Prisma
npx prisma generate

# 4. Synchroniser le schéma DB (si DB vierge)
npx prisma db push

# 5. Seed (catégories, blog, paramètres)
npm run db:seed

# 6. Lancer le serveur
npm run dev
```

## Endpoints API

### Public
- `GET /api/health` — Health check
- `GET /api/categories` — Catégories
- `GET /api/artisans` — Recherche artisans
- `GET /api/artisans/featured` — Artisans en vedette
- `GET /api/artisans/:slug` — Profil artisan
- `GET /api/blog` — Articles blog

### Authentifié
- `POST /api/auth/signup` — Inscription
- `GET /api/auth/session` — Session courante
- `PUT /api/auth/profile` — Modifier profil
- `GET/POST /api/orders` — Commandes
- `GET/POST /api/messages/*` — Messagerie
- `GET/PUT /api/notifications` — Notifications
- `GET/POST /api/wallet` — Portefeuille
- `POST /api/kyc/submit` — KYC

### Admin
- `GET /api/admin/stats` — Statistiques
- `GET /api/admin/artisans` — Gestion artisans
- `PUT /api/admin/settings` — Paramètres

## Scripts

```bash
npm run dev          # Serveur dev (hot reload)
npm run build        # Build production
npm run start        # Serveur production
npm run db:generate  # Regénérer client Prisma
npm run db:push      # Sync schéma → DB
npm run db:migrate   # Migration dev
npm run db:seed      # Seed données initiales
npm run db:studio    # Interface admin Prisma
```
