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

## Cosa c'è nell'app

| ruolo | sezioni |
|---|---|
| **Cliente** | home con i riepiloghi; misurazioni con foto e colori secondo l'obiettivo; la mia scheda (con "Fatto" e PDF); diario con andamento dei carichi; alimentazione; appuntamenti (con file per il calendario); libreria esercizi; profilo e consensi |
| **Collaboratore** | home con l'agenda del giorno; i clienti che segue (profilo, misurazioni, diario in lettura, editor della scheda, piani alimentari, appuntamenti); agenda; gestione della libreria esercizi |
| **Amministratore** | come il collaboratore, su tutti i clienti; in più assegna i collaboratori ed elimina i piani alimentari e le foto |

---

## Utenti di prova

Password uguale per tutti: `password123`.

| email | ruolo | a cosa serve |
|---|---|---|
| `mario@markustank.com` | CLIENTE | obiettivo MASSA, 57 misurazioni, **solo schede archiviate**, nessun piano alimentare, profilo da completare (manca l'altezza) |
| `cliente.dimagrimento@markustank.com` | CLIENTE | Sara Conti, DIMAGRIMENTO: 4 misurazioni, scheda full body, diario breve, 4 appuntamenti (passati e futuri), piano ipocalorico |
| `cliente.ricomposizione@markustank.com` | CLIENTE | Paolo Galli, RICOMPOSIZIONE: scheda Upper / Lower, **6 settimane di diario** (panca e squat: il grafico), 3 appuntamenti, piano con **valori nutrizionali mancanti** |
| `cliente.salute@markustank.com` | CLIENTE | Elena Marino, SALUTE: scheda a 2 sessioni, un appuntamento passato, **mai usato il diario** |
| `cliente.performance@markustank.com` | CLIENTE | Davide Costa, PERFORMANCE: scheda di forza e **nient'altro** (stati vuoti) |
| `massimo@markustank.com` | CLIENTE | isolamento fra clienti; scheda attiva **senza sessioni** |
| `giulia@markustank.com` | CLIENTE | **nessuna scheda e nessun piano**: è il cliente su cui provare le creazioni senza archiviare i dati di prova degli altri |
| `admin@markustank.com` | ADMIN | accesso completo |
| `collaboratore@markustank.com` | COLLABORATOR | Luca Verdi, segue Mario |
| `collaboratore2@markustank.com` | COLLABORATOR | Marco Russo, non segue nessuno |

Nei quattro clienti per obiettivo, l'ultima misurazione ha di proposito
variazioni favorevoli e sfavorevoli, per vedere tutti i colori della regola
in `app/types/misurazione.ts`.

**Attenzione:** questi utenti sono inseriti con `id = aut_user_id`. Un account
creato dalla registrazione pubblica oggi ha i due id diversi e non riesce a
creare né a vedere i propri dati: è un difetto aperto del backend
(`Attention.md`, 4.2). Per i test usa gli utenti di questa tabella. Creando una
scheda o un piano per un cliente che ne ha già uno attivo, quello viene
archiviato e il backend non permette di riattivarlo: per le prove usa Giulia.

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
  types/          tipi e logica pura condivisi (misurazioni, scheda, editor,
                  diario, appuntamenti, agenda, nutrizione…), collaudabili
                  senza montare nulla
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

**Come si collauda una schermata.** Oltre a `npm run typecheck`: la logica
pura con script contro il backend vero, e la pagina nel browser vero (Chrome
senza interfaccia pilotato da Playwright), a 390px e 1280px, con il login
dalla pagina, gli errori di console raccolti e le foto guardate. Molti difetti
di queste settimane (layout mai applicato, grafico fuori dallo schermo, menu
che restava aperto, avvisi che non sparivano) si sono visti solo così.
