import { NOM_SEUL } from './reglages.js';
import { add, monOf, hm } from './dates.js';
import { resultat } from './rencontres.js';
import { EMOJI } from './pictos.js';
// Agendas (.ics et Google)

export const evTitle = m => `${m.home ? EMOJI.dom : EMOJI.ext} ${NOM_SEUL[m.team] || m.team} ${m.home ? 'contre' : 'à'} ${m.opp}` + (resultat(m) ? ' · ' + resultat(m) : m.dated ? '' : ' (date à confirmer)');
export const evDesc = (m, site) => `${resultat(m) ? resultat(m) + '\n' : ''}${m.home ? 'Domicile' : 'Extérieur'} · ${m.kind} · ${m.comp} · ${m.poule}\nCode rencontre : ${m.code}${site ? '\n\nCalendrier complet : ' + site : ''}`;
// Rencontres à mettre dans les agendas : à venir et passées (les passées gardent leur score)
export function agendaList(up, past) {
  const P = new Map(past.filter(m => m.code).map(m => [m.code, m]));
  const U = up.filter(m => m.code).map(m => P.has(m.code) ? { ...m, ...P.get(m.code), salle: m.salle, adr: m.adr, cp: m.cp, ville: m.ville } : m);
  return [...U, ...[...P.values()].filter(m => !U.some(u => u.code === m.code))];
}
const ie = s => String(s || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
const enc = new TextEncoder();
const fold = l => { // lignes de 75 octets au plus (norme iCalendar)
  const out = []; let cur = '', n = 0;
  for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 75) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n');
};
const st = d => d.replace(/-/g, '');
export function ics(list, name, stamp) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ASA Maisons-Alfort Handball//Planning//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + ie('ASA Handball – ' + name), 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  for (const m of list) {
    if (!m.code || !m.wk) continue;
    const sum = evTitle(m);
    L.push('BEGIN:VEVENT', 'UID:' + String(m.code).replace(/[^A-Za-z0-9-]/g, '') + '@asa-maisons-alfort-handball', 'DTSTAMP:' + stamp);
    if (m.dated) { const e = Math.min(m.t + m.dur, 1439); L.push('DTSTART;TZID=Europe/Paris:' + st(m.le) + 'T' + hm(m.t).replace(':', '') + '00', 'DTEND;TZID=Europe/Paris:' + st(m.le) + 'T' + hm(e).replace(':', '') + '00'); }
    else { const sat = add(monOf(m.wk), 5); L.push('DTSTART;VALUE=DATE:' + st(sat), 'DTEND;VALUE=DATE:' + st(add(sat, 2)), 'TRANSP:TRANSPARENT'); }
    L.push('SUMMARY:' + ie(sum), 'LOCATION:' + ie([m.salle, m.adr, m.cp, m.ville].filter(Boolean).join(', ')),
      'DESCRIPTION:' + ie(evDesc(m)), 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
