/**
 * Agendas Google de l'ASA Maisons-Alfort Handball.
 *
 * Ce script tourne dans le compte Google du club. Toutes les heures, il lit le planning publié sur
 * https://asa-maisons-alfort-handball.github.io/planning/data/events.json et met à jour un agenda
 * public par équipe, plus un agenda avec tous les matchs du club.
 *
 * Mise en place : voir google/README.md.
 *   1. installer()     : crée les agendas, les rend publics, lance une première synchronisation
 *                        et programme la synchronisation toutes les heures.
 *   2. afficherLiens() : affiche les identifiants des agendas, à transmettre pour le site.
 *
 * Le script ne touche qu'aux agendas qu'il a créés lui-même.
 */

const SOURCE = 'https://asa-maisons-alfort-handball.github.io/planning/data/events.json';
const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
const TZ = 'Europe/Paris';
const PREFIXE = 'ASA Handball – ';
const MAX_CREATIONS = 2;   // nouveaux agendas créés au plus par passage (limite de Google sur les comptes récents)
const PAUSE_EVENT = 800;   // pause en millisecondes après chaque création d'événement

function installer() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'synchroniser')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('synchroniser').timeBased().everyHours(1).create();
  synchroniser();
  afficherLiens();
}

function synchroniser() {
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(1000)) return; // une synchronisation est déjà en cours
  try {
    const rep = UrlFetchApp.fetch(SOURCE + '?t=' + Date.now(), { muteHttpExceptions: true });
    if (rep.getResponseCode() !== 200) throw new Error('Calendrier illisible (HTTP ' + rep.getResponseCode() + ')');
    const data = JSON.parse(rep.getContentText());
    const props = PropertiesService.getScriptProperties();
    const debut = jour(data.from), fin = jour(data.to);
    const limite = Date.now() + 5 * 60 * 1000; // Apps Script coupe à 6 minutes : on s'arrête avant
    let creations = 0;
    for (const c of data.calendars) {
      if (Date.now() > limite) { console.log('Temps écoulé, la suite sera faite au prochain passage.'); break; }
      try {
        const existe = !!props.getProperty('cal_' + c.slug);
        if (!existe && creations >= MAX_CREATIONS) { console.log(c.name + ' : agenda créé au prochain passage.'); continue; }
        const cal = agenda(c, props);
        if (!existe) creations++;
        const evs = data.events.filter(e => e.cals.indexOf(c.slug) >= 0);
        const n = synchroniserAgenda(cal, evs, debut, fin, limite);
        console.log(c.name + ' : ' + evs.length + ' matchs, ' + n + ' modification(s)');
      } catch (err) {
        if (/trop grand nombre|too many|rate limit|quota/i.test(String(err))) {
          console.warn('Google limite les créations pour le moment. Le prochain passage, dans une heure, reprendra là où celui-ci s\'est arrêté.');
          break;
        }
        throw err;
      }
    }
  } finally {
    verrou.releaseLock();
  }
}

function synchroniserAgenda(cal, evs, debut, fin, limite) {
  const existants = {};
  let n = 0;
  cal.getEvents(debut, fin).forEach(e => {
    const uid = e.getTag('uid');
    if (!uid) return;
    if (existants[uid]) { e.deleteEvent(); n++; } else existants[uid] = e; // doublon éventuel
  });
  for (const e of evs) {
    if (Date.now() > limite) return n;
    const s = e.allDay ? jour(e.start) : heure(e.start), f = e.allDay ? jour(e.end) : heure(e.end);
    const opts = { location: e.location, description: e.description };
    const o = existants[e.uid];
    delete existants[e.uid];
    if (!o) {
      const ev = e.allDay ? cal.createAllDayEvent(e.title, s, f, opts) : cal.createEvent(e.title, s, f, opts);
      ev.setTag('uid', e.uid);
      n++;
      Utilities.sleep(PAUSE_EVENT); // Google limite le nombre de créations rapprochées
      continue;
    }
    let modif = false;
    if (o.getTitle() !== e.title) { o.setTitle(e.title); modif = true; }
    if (o.getLocation() !== e.location) { o.setLocation(e.location); modif = true; }
    if (o.getDescription() !== e.description) { o.setDescription(e.description); modif = true; }
    if (e.allDay) {
      if (!o.isAllDayEvent() || o.getAllDayStartDate().getTime() !== s.getTime() || o.getAllDayEndDate().getTime() !== f.getTime()) { o.setAllDayDates(s, f); modif = true; }
    } else if (o.isAllDayEvent() || o.getStartTime().getTime() !== s.getTime() || o.getEndTime().getTime() !== f.getTime()) {
      o.setTime(s, f); modif = true;
    }
    if (modif) n++;
  }
  // Matchs qui ne sont plus dans le planning (annulés ou changés d'équipe)
  Object.keys(existants).forEach(uid => { existants[uid].deleteEvent(); n++; });
  return n;
}

function agenda(c, props) {
  const cle = 'cal_' + c.slug, nom = PREFIXE + c.name;
  const id = props.getProperty(cle);
  let cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) {
    cal = CalendarApp.createCalendar(nom, {
      timeZone: TZ,
      summary: 'Matchs ' + (c.slug === 'club' ? 'de toutes les équipes' : 'de l\'équipe ' + c.name) + ' de l\'ASA Maisons-Alfort Handball, mis à jour automatiquement. Calendrier complet : ' + SITE
    });
    props.setProperty(cle, cal.getId());
    Utilities.sleep(5000);
    try {
      Calendar.Acl.insert({ role: 'reader', scope: { type: 'default' } }, cal.getId()); // agenda public en lecture
    } catch (err) {
      console.warn('Impossible de rendre public l\'agenda ' + nom + ' : ' + err + '. Vérifie que le service « Google Calendar API » est ajouté au projet.');
    }
  }
  if (cal.getName() !== nom) cal.setName(nom);
  return cal;
}

function afficherLiens() {
  const props = PropertiesService.getScriptProperties().getProperties(), ids = {};
  Object.keys(props).filter(k => k.indexOf('cal_') === 0).sort().forEach(k => { ids[k.slice(4)] = props[k]; });
  console.log('À transmettre pour le site (data/google.json) :\n' + JSON.stringify(ids, null, 1));
}

const jour = s => Utilities.parseDate(s, TZ, 'yyyy-MM-dd');
const heure = s => Utilities.parseDate(s, TZ, "yyyy-MM-dd'T'HH:mm:ss");
