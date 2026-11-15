# MT Gestione Clienti — Frontend

Interfaccia del gestionale per personal trainer. Consuma le API del progetto
backend, che vive in una repository separata.

- **Backend:** https://github.com/RaffaeleCarrieri/MT-GESTIONE-CLIENTI-B4F
- **Piano di apprendimento:** `LEARNING_PLAN_FE.md`
- **Punti aperti scoperti lavorando:** `Attention.md`

---

## Stack

| | |
|---|---|
| Framework | Nuxt 4, in modalità SPA (`ssr: false`): un gestionale dietro login non ha bisogno di essere indicizzato |
| Vista | Vue 3 con `<script setup>` |
| Componenti | Nuxt UI 4 (`UAuthForm`, `UDashboard*`, `UPageCard`, …) |
| Stili | Tailwind CSS 4, palette "Blue Camouflage" in `app/assets/css/main.css` |
| Stato condiviso | Pinia 3 |
| Validazione | Zod 4 |
| Tipi | TypeScript in modalità stretta, verificati con `vue-tsc` |

Le chiamate al backend passano **tutte** da `app/composables/useApi.ts`: allega
il token, toglie l'involucro `{ success, data }` e traduce gli errori in
messaggi leggibili. Non usare `$fetch` direttamente nelle pagine.

---

## Avvio in locale

Servono tre processi, **in quest'ordine**:

```bash
# 1. Redis (il backend ci tiene le sessioni). Senza, il login resta appeso.
docker start <container-redis>          # oppure: docker run -d -p 6379:6379 redis

# 2. Backend sulla 3100, nella sua cartella. La build di produzione è più
#    stabile di `npm run dev`; ogni modifica al backend richiede una nuova build.
npm run build && PORT=3100 node .output/server/index.mjs

# 3. Frontend sulla 3000, in questa cartella
npm install
cp .env.example .env
npm run dev
```

### Comandi

| comando | cosa fa |
|---|---|
| `npm run dev` | avvia in sviluppo con ricarica automatica |
| `npm run typecheck` | controlla i tipi, template compresi: Vite compila anche codice con errori di tipo |
| `npm run build` | compila per la produzione |
| `npm run preview` | avvia la build compilata |

---

## Utenti di prova

Password uguale per tutti: `password123`.

| email | ruolo | obiettivo | a cosa serve |
|---|---|---|---|
| `mario@markustank.com` | CLIENTE | MASSA | storico lungo (57 misurazioni), **solo schede archiviate** |
| `cliente.dimagrimento@markustank.com` | CLIENTE | DIMAGRIMENTO | Sara Conti, 4 misurazioni, scheda full body (3 sessioni) |
| `cliente.ricomposizione@markustank.com` | CLIENTE | RICOMPOSIZIONE | Paolo Galli, 4 misurazioni, scheda Upper / Lower |
| `cliente.salute@markustank.com` | CLIENTE | SALUTE | Elena Marino, 4 misurazioni, scheda a 2 sessioni |
| `cliente.performance@markustank.com` | CLIENTE | PERFORMANCE | Davide Costa, 4 misurazioni, scheda di forza |
| `massimo@markustank.com` | CLIENTE | — | isolamento fra clienti; scheda attiva **senza sessioni** |
| `giulia@markustank.com` | CLIENTE | — | cliente senza collaboratore |
| `admin@markustank.com` | ADMIN | — | accesso completo |
| `collaboratore@markustank.com` | COLLABORATOR | — | segue Mario |
| `collaboratore2@markustank.com` | COLLABORATOR | — | non segue nessuno |

Nei quattro clienti per obiettivo, l'ultima misurazione ha di proposito
variazioni favorevoli e sfavorevoli: serve a vedere tutti i colori della
regola in `app/types/misurazione.ts`.

**Attenzione:** questi utenti sono inseriti con `id = aut_user_id`. Un account
creato dalla registrazione pubblica oggi ha i due id diversi e non riesce a
creare né a vedere misurazioni: è un difetto aperto del backend. Per i test usa
gli utenti di questa tabella.

---

## Struttura delle cartelle

```
app/
  pages/          una pagina per file; il percorso decide l'indirizzo
  layouts/        app (area riservata con menu) e onboarding
  components/     pezzi di interfaccia riutilizzabili
  composables/    useApi: l'unico punto da cui passano le chiamate
  stores/         user (chi sei) e onboarding (risposte in corso)
  middleware/     auth.global: chi può stare su quale pagina
  types/          tipi e logica pura condivisi, collaudabili senza montare nulla
  assets/css/     main.css, con la palette
```

---

## Cose da sapere prima di scrivere codice

**Il token non è nel corpo della risposta di login.** Arriva nell'header
`Authorization`, nella forma `Bearer <token>`. Il browser può leggerlo solo
perché il backend manda `Access-Control-Expose-Headers: Authorization`.

**401 e 403 vanno trattati diversamente.** Il 401 significa "non so chi sei":
`useApi` cancella il token e riporta al login. Il 403 significa "so chi sei ma
questo non ti compete": si mostra un messaggio, senza disconnettere.

**curl non è il browser.** Il browser manda una richiesta `OPTIONS` (preflight)
prima di ogni chiamata con il token, e applica il CORS; curl e Postman no. Se il
frontend dice "Impossibile raggiungere il backend" ma i servizi sono accesi, il
primo sospetto è il CORS. Per provare una rotta come la usa il browser:

```bash
curl -i -X OPTIONS http://localhost:3100/api/physical-checks \
  -H 'Origin: http://localhost:3000' \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization,content-type'
```

La risposta deve essere 2xx, con gli header `Access-Control-Allow-*`.

**Gli elenchi annidati non arrivano ordinati.** Sessioni ed esercizi di una
scheda portano un campo `order_index`: va usato per ordinarli prima di mostrarli.

**Responsive sempre.** Ogni schermata deve funzionare su telefono, tablet e
computer, con i breakpoint standard di Tailwind.
