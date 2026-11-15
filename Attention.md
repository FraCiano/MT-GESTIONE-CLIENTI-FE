# Attenzione — punti aperti scoperti lavorando sul frontend

Documento di lavoro. Ogni voce riporta il problema, come è stato verificato, la
decisione presa e i passi concreti da eseguire. Va aggiornato man mano che i
punti si chiudono.

Ultimo aggiornamento: 15 novembre 2026 (sera).

---

## 1. Peso, altezza e occupazione nella registrazione

### Il problema

Il contratto `SignupRequest` (backend, `types/api.types.ts`) dichiara **dieci
campi**: nome, cognome, email, password, dataNascita, telefono, peso, altezza,
lavoro, allowGdpr.

L'implementazione di `POST /api/public/auth/signup` **ne usa sette**. Tre
vengono ricevuti e silenziosamente buttati via:

| campo | cosa succede oggi | perché |
|---|---|---|
| `peso` | ignorato | `mt_users` non ha una colonna per il peso: esiste solo `height`. Il peso appartiene a `mt_physical_checks`, che è una tabella diversa |
| `lavoro` | ignorato | non esiste alcuna colonna corrispondente in `mt_users` |
| `allowGdpr` | ignorato | il codice scrive `gdpr_consent: true` in modo fisso |

Il terzo caso è il più grave e non è solo tecnico: **chiediamo un consenso
all'utente e poi lo registriamo come dato a prescindere da cosa ha scelto.**
Un utente che rifiuta il consenso risulta comunque averlo prestato.

Allo stesso modo, `city` è scritto fisso a `"Roma"` per chiunque si registri.

### Come è stato verificato

Lettura di `server/api/public/auth/signup/index.post.ts` e confronto con
`SignupRequest` in `types/api.types.ts` e `MtUser` in `types/database.types.ts`.
Registrazione di prova eseguita contro il backend in esecuzione: l'utente viene
creato con ruolo CLIENTE, i tre campi non compaiono in alcuna tabella.

### La decisione

**I tre campi escono dalla registrazione.** La registrazione resta un modulo
breve — solo ciò che serve a creare l'account — e i dati di allenamento
vengono raccolti dopo, in un **onboarding dedicato** da progettare.

Motivo: un modulo di registrazione lungo scoraggia chi si iscrive, e questi tre
dati non servono a creare l'account. Chiederli dopo, in un percorso guidato,
è più efficace e permette di spiegare a cosa servono.

### Passi per il backend

1. Rimuovere `peso`, `altezza` e `lavoro` da `SignupRequest`.
2. Non scrivere più `height` nella insert di `mt_users` durante il signup.
3. `gdpr_consent` deve valere quanto ricevuto in `allowGdpr`, **non** `true`
   fisso. Se il consenso manca, rifiutare la registrazione con 400.
4. Rimuovere `city: "Roma"` fisso: scrivere `null`.
5. **Non** creare colonne nuove e **non** toccare `mt_physical_checks` in fase
   di registrazione: la raccolta di quei dati passa all'onboarding.

### Passi per il frontend

1. Togliere i campi peso, altezza e occupazione da `app/pages/registrazione.vue`.
   *(fatto)*
2. Progettare l'onboarding successivo al primo accesso. *(da fare)*

### Cosa resta aperto

L'onboarding va progettato: quali dati chiedere, in quanti passaggi, se sia
saltabile e come riprenderlo. Da decidere insieme.

Nota tecnica per quando lo faremo: il **peso** va scritto in
`mt_physical_checks` tramite `POST /api/physical-checks`, che accetta tutti i
campi come opzionali tranne `client_id`. L'**altezza** va invece in
`mt_users.height`, ma oggi non esiste alcun endpoint per aggiornare il profilo
utente: andrà creato.

---

## 2. Nessun endpoint elenca gli utenti — CHIUSO

> **Chiuso a novembre 2026.** Esistono `GET /api/users`, `GET /api/users/:id` e
> `PATCH /api/users/:id/collaborator` (commit `b1d10dd1` del backend). Il testo
> sotto resta come storia della decisione.

### Il problema

Gli endpoint che restituiscono i dati di un cliente richiedono un `clientId`.
Per un CLIENTE il parametro viene ignorato e si usa il proprio id, quindi le
sue pagine funzionano. Per **ADMIN e COLLABORATOR il `clientId` è obbligatorio**,
e non esiste alcun endpoint che restituisca l'elenco degli utenti.

Il risultato è che chi gestisce i clienti **non ha modo di sapere quali clienti
esistono**, né di ottenere un id da passare agli altri endpoint.

### Come è stato verificato

Elenco completo di `server/api/`: 39 file, nessuna cartella `users`. Lettura di
`physical-checks/index.get.ts`, `workout-plans/index.get.ts`,
`workout-logs/index.get.ts`: tutti richiedono `clientId` per i ruoli non
CLIENTE. Unica eccezione `appuntamenti/index.get.ts`, che per ADMIN senza
parametri restituisce tutti gli appuntamenti.

### Conseguenza pratica

| ruolo | cosa può mostrare l'interfaccia oggi |
|---|---|
| CLIENTE | tutto: check fisici, scheda, diario, appuntamenti, esercizi |
| ADMIN | solo appuntamenti e libreria esercizi |
| COLLABORATOR | quasi nulla: serve anche `collaborator_id`, oggi quasi sempre vuoto |

**L'intera area di gestione clienti è bloccata** finché l'endpoint non esiste.

### La decisione

Serve `GET /api/users` con filtri e paginazione, più `GET /api/users/:id` per
il dettaglio. È area del Lead. Prompt puntuale già preparato.

---

## 3. Punti del piano che risultano superati

Verificati sul codice il 24 agosto 2026, risultano **non più validi** rispetto
a quanto scritto nei piani di apprendimento:

- **"La registrazione pubblica crea utenti ADMIN"** — non più vero. Il signup
  scrive `role_id: 1`, e la tabella `mt_roles` associa 1 a CLIENTE
  (2 = ADMIN, 3 = COLLABORATOR).
- **"Nessun endpoint per la nutrizione"** — non più vero. Esistono sei endpoint
  `nutrition-plans` e tre `progress-photos`. Da segnalare a Dev C, che potrebbe
  ritenersi ancora bloccato.
- **"Entrambi gli health sono stati eliminati"** — i due `ping` esistono, ma
  sono protetti da autenticazione e **non toccano il database**: non servono né
  da controllo di stato né da keep-alive per Supabase.

---

## 4. Difetti del backend trovati lavorando sul frontend (novembre 2026)

Tutti verificati con richieste vere. Il backend non è area del frontend: qui si
segnala, la correzione spetta a chi lo segue. Lo stato si aggiorna man mano.

| # | difetto | effetto | stato |
|---|---|---|---|
| 4.1 | il middleware rispondeva **401 al preflight `OPTIONS`** | dal browser falliva ogni chiamata con il token: "Impossibile raggiungere il backend" | **corretto** in `ef506be5` |
| 4.2 | **id di sessione sbagliato**: `profile.id` contiene l'id di autenticazione, ma le chiavi esterne puntano a `mt_users.id` | chi si registra dall'app non può creare né vedere misurazioni, schede, appuntamenti (500 o elenchi vuoti). Gli utenti di prova non lo rivelano perché hanno i due id uguali | **aperto**, prompt consegnato |
| 4.3 | `video_url` accetta **`javascript:...`** (`z.string().url()` lo considera valido) | in un link verrebbe eseguito al click. Il frontend lo neutralizza (`urlSicuro` in `types/esercizio.ts`), ma il dato resta salvabile | **aperto** |
| 4.4 | nessuna **rotta pubblica di salute** che tocchi il database | Supabase si è già congelato per inattività | **aperto**, prompt consegnato |
| 4.5 | mancano gli endpoint per **attivare / sospendere un cliente** e per **cambiare password** | quelle schermate del piano non si possono realizzare | **aperto** |
| 4.6 | `GET /api/users/me/training-profile?clientId=` risponde **403** per un cliente altrui, mentre `GET /api/users/:id` risponde **404** apposta | confrontando le due risposte un collaboratore può capire se un id esiste | **aperto**; il frontend non chiede il profilo di allenamento prima che il cliente sia confermato |
| 4.7 | eliminando un esercizio usato nel diario il 409 dice "utilizzato in una o più **schede**" | messaggio impreciso | **aperto**; il frontend mostra un messaggio che copre anche il diario |
| 4.8 | `PATCH /api/nutrition-plans/:id` cambia **solo il nome** | per correggere anche un grammo serve un piano nuovo | **aperto**; il frontend lo presenta come "nuova versione" |
| 4.9 | `POST /api/nutrition-plans` **non è atomico** (archivia, poi inserisce piano, pasti e alimenti separatamente) | un errore a metà lascia il cliente con un piano incompleto | **aperto**; il frontend valida tutto prima di inviare |
| 4.10 | le foto dei progressi le può eliminare **solo l'amministratore** | un cliente non può togliere una foto caricata per errore (diritto alla cancellazione) | **aperto**; il frontend lo dice al cliente |
| 4.11 | il caricamento delle foto si fida del tipo dichiarato dal browser | rischio basso: il file viene servito come immagine | **aperto**; il frontend comunque ricodifica in JPEG e toglie i metadati GPS |
| 4.12 | `PATCH /api/appuntamenti/:id` non accetta `null`; cambiando tipo da "altro" a un altro, `custom_type` resta | le note si svuotano solo con `""`; un dato vecchio resta nel database | **aperto**, innocuo per l'interfaccia |


### Dati di prova toccati dai collaudi del backend

La "Scheda Massa" di Mario risulta archiviata il 1 novembre 2026 alle 16:09,
durante una sessione di collaudo del backend: una prova ha probabilmente creato
e poi cancellato una scheda nuova, archiviando quella esistente. Per decisione
di Francesco Mario resta così; le schede attive di prova sono sui quattro
clienti per obiettivo (vedi README).
