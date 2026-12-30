/* =====================================================================
   Language. Dutch pages live in the site root, English pages in /en/.
   <html lang="nl"> or <html lang="en" data-root="../"> tells the scripts
   which texts to use and where the images are.
   ===================================================================== */
const LANG = (document.documentElement.lang || 'en').slice(0, 2) === 'nl' ? 'nl' : 'en';
const LOCALE = LANG === 'nl' ? 'nl-NL' : 'en-GB';
const ROOT = document.documentElement.dataset.root || '';

const STRINGS = {
  en: {
    // general
    close: 'Close', send: 'Sending…', retry: 'Try again', anywhere: 'Anywhere', allRoutes: 'All routes',
    sendFailed: 'Sending failed. Please try again or email us at {email}.', sendFailedTitle: 'Not sent yet',
    noEindhoven: 'Please note: private flights to and from Eindhoven Airport are no longer allowed. We are happy to suggest an airport nearby, such as Rotterdam, Maastricht or Antwerp.',
    passenger: 'passenger', passengers: 'passengers', paxCount: '{n} {word}', upTo: 'Up to {n}', phPax: 'E.g. 4',
    upToPax: 'up to {n} passengers', choose: 'Choose', pax12: '12+',
    // sign-up
    signedUp: 'Signed up ✓',
    // cards
    moreInfo: 'MORE INFO ›', photo: 'photo', prevPhoto: 'Previous photo', nextPhoto: 'Next photo',
    cardLabel: '{from} to {to}, {when}, {price}. More info',
    window: 'Available between {a} and {b}', flexible: 'FLEXIBLE',
    // new flight request
    newRequest: 'NEW FLIGHT REQUEST', buildOwn: 'Plan your <em>own flight</em>',
    buildOwnLead: 'Complete your trip and leave your details. We will send you a tailored proposal.',
    yourTrip: 'YOUR TRIP', yourDetails: 'YOUR DETAILS', yourFlight: 'YOUR FLIGHT',
    fFrom: 'FROM', fTo: 'TO', fDeparture: 'DEPARTURE DATE', fReturn: 'RETURN DATE', fPax: 'PASSENGERS',
    fName: 'NAME', fEmail: 'EMAIL', fPhone: 'PHONE NUMBER', fNote: 'MESSAGE',
    phFrom: 'Departure', phTo: 'Destination', phName: 'First and last name', phEmail: 'you@example.com',
    phPhone: '+44 7700 900123', phNote: 'For example preferred departure time, luggage or pets',
    phNoteLeg: 'For example luggage, pets or a question about the flight',
    wantReturn: 'I also want a return flight', sendRequest: 'Send request',
    requestNote: 'Your request is without obligation. You receive a proposal first; the flight is only booked once you agree. Read our <a href="/en/privacy" target="_blank" rel="noopener">privacy statement</a>.',
    requestSent: 'Request sent', oneWay: 'One way', roundTrip: 'Return', out: 'out', back: 'back',
    // confirmation after sending (the steps are shown numbered)
    doneThanksRequest: 'Thank you, {name}! We have received your request.', doneThanksReservation: 'Thank you, {name}! We have received your reservation.',
    doneYourRequest: 'YOUR REQUEST', doneYourReservation: 'YOUR RESERVATION', doneNext: 'WHAT HAPPENS NEXT?', doneSeeLegs: 'View empty legs →',
    dRoute: 'Route', dTrip: 'Trip', dDeparture: 'Departure', dOut: 'Outbound', dBack: 'Return', dPax: 'Passengers', dPlane: 'Aircraft', dPrice: 'Price', dTotal: 'Total', dEmail: 'Confirmation to',
    doneNextRequest: ['We look for aircraft that suit your trip.', 'You receive a proposal by email as soon as possible.', 'The flight is only booked once you agree.'],
    doneNextReservation: ['We ask the operator to confirm the flight.', 'You receive the confirmation by email as soon as possible.', 'After that we go through the final details with you.'],
    // empty leg reservation
    emptyLeg: 'EMPTY LEG', anyDate: 'Any date', legsFound: '{n} EMPTY LEGS FOUND',
    noLegFound: 'No empty leg found',
    noLegText: 'There is currently no empty flight that matches your search. We can request a new flight for you instead.',
    requestNew: 'Request a new flight', reserveLeg: 'Reserve this empty leg',
    reserveNote: 'Your reservation is only final once the operator confirms it. Routes and times can change until shortly before departure. Read our <a href="/en/privacy" target="_blank" rel="noopener">privacy statement</a>.',
    tooMany: 'This aircraft seats up to {n} passengers.',
    reservationSent: 'Reservation sent',
    // detail pop-up
    share: 'Share', shareLabel: 'Share this flight', departure: 'DEPARTURE', paxLabel: 'PASSENGERS',
    aboutFlight: 'ABOUT THIS FLIGHT', aircraft: 'Aircraft', cls: 'Class', duration: 'Flight time', distance: 'Distance',
    normalPrice: 'Regular price', youSave: 'You save', perPerson: 'Price per person', withPax: 'with {n} passengers',
    perPersonShort: '{price} per person', terms: 'TERMS', ppCard: '{price} pp', wholePlane: 'for the whole aircraft',
    term1Title: 'Confirmed by the operator.', term1: 'An empty leg is only final once the operator has confirmed it.',
    term2Title: 'Depends on the original flight.', term2: 'If the original flight changes, this flight may change or be cancelled too.',
    reserve: 'RESERVE ›', mapFailed: 'The map could not be loaded.', photos: 'Photos',
    normally: 'normally {price}', shareWhatsApp: 'Share via WhatsApp', copyLink: 'Copy link', linkCopied: 'Link copied ✓',
    moreOptions: 'More options', copyThisLink: 'Copy this link:',
    // trip card
    searchLegs: 'Search empty legs', requestFlight: 'Request this flight',
    // empty legs page
    on: 'On {date}', flight1: '1 flight', flightsN: '{n} flights',
    noLegsOnDay: 'No empty legs on {date}. These fly in the week around it.',
    weekAround: 'A week around your date', legs1: 'empty leg', legsN: 'empty legs', ofTotal: ' of {n}',
    noLegsAround: 'No empty legs around {date}', noLegsRoute: 'No empty legs on this route', noLegsNow: 'No empty legs available right now',
    noLegsLead: 'Request a new flight and we will send you a tailored proposal.', requestAFlight: 'Request a flight',
    // contact
    messageSent: 'Message sent', thanks: 'Thank you, {name}. We will get back to you as soon as possible at {email}.',
    // popular destinations in the search bar
    // calendar and form checks (the browser would otherwise use its own language)
    chooseDate: 'Choose a date', prevMonth: 'Previous month', nextMonth: 'Next month', clearDate: 'Clear date', timeOfDay: 'Time', timeOptional: 'optional', timePh: 'e.g. 14:30', timeAny: 'No preference', timeBad: 'Enter a time such as 14:30', timeList: 'Show times', timeDone: 'Done',
    vRequired: 'Please fill in this field.', vSelect: 'Please choose an option.', vCheck: 'Please tick this box.',
    vEmail: 'Please enter a valid email address, e.g. name@example.com.', vDateMin: 'Please choose a date from {date}.',
    vInvalid: 'Please check this field.',
    // split the cost, return trips, route map
    splitSummary: 'Split the cost', splitFrom: 'from {price} pp',
    togetherTitle: 'Flying together?', togetherSub: 'With {n} you each pay {price}. Send the flight to your travel companions.', togetherBtn: 'Send via WhatsApp',
    togetherMsg: 'Fancy coming along? ✈️\nPrivate jet {route}\n{when} · {plane}\nWith {n} we each pay {pp} (whole jet {price})\n{url}',
    splitTitle: 'SPLIT THE COST', splitWith: 'With {n}', splitNote: 'The price of {price} is for the whole aircraft',
    comboOut: 'OUT', comboBack: 'BACK', comboReserve: 'RESERVE BOTH ›', comboBadge: 'RETURN TRIP', comboYourTrip: 'YOUR RETURN TRIP',
    comboLead: '2 empty legs · {price} in total · up to {n} passengers', comboSubmit: 'Reserve both flights · {price}',
    returns1: 'return trip', returnsN: 'return trips', noReturns: 'No return trips on this route',
    popularFrom: 'Amsterdam', popularTo: ['London', 'Nice', 'Ibiza', 'Cannes', 'Geneva', 'Paris'],
    // suggestions under the From and To fields, in this order (Dutch and Belgian airports first)
    fromCities: ['Amsterdam', 'Rotterdam', 'Antwerp', 'Brussels'],
    toCities: ['Nice', 'Cannes', 'Ibiza', 'Palma de Mallorca', 'Geneva', 'Paris', 'Milan', 'Málaga', 'Olbia', 'Mykonos', 'Sion', 'Zurich']
  },
  nl: {
    close: 'Sluiten', send: 'Versturen…', retry: 'Opnieuw proberen', anywhere: 'Overal', allRoutes: 'Alle routes',
    sendFailed: 'Versturen is niet gelukt. Probeer het opnieuw of mail ons via {email}.', sendFailedTitle: 'Nog niet verstuurd',
    noEindhoven: 'Let op: van en naar Eindhoven Airport zijn geen privévluchten meer toegestaan. We stellen je graag een vliegveld in de buurt voor, zoals Rotterdam, Maastricht of Antwerpen.',
    passenger: 'passagier', passengers: 'passagiers', paxCount: '{n} {word}', upTo: 'Tot {n}', phPax: 'Bijv. 4',
    upToPax: 'tot {n} passagiers', choose: 'Kies', pax12: '12+',
    signedUp: 'Aangemeld ✓',
    moreInfo: 'MEER INFORMATIE ›', photo: 'foto', prevPhoto: 'Vorige foto', nextPhoto: 'Volgende foto',
    cardLabel: '{from} naar {to}, {when}, {price}. Meer informatie',
    window: 'Beschikbaar tussen {a} en {b}', flexible: 'FLEXIBEL',
    newRequest: 'NIEUWE VLUCHTAANVRAAG', buildOwn: 'Stel je <em>eigen vlucht</em> samen',
    buildOwnLead: 'Vul je reis aan en laat je gegevens achter. We sturen je een voorstel op maat.',
    yourTrip: 'JE REIS', yourDetails: 'JE GEGEVENS', yourFlight: 'JE VLUCHT',
    fFrom: 'VAN', fTo: 'NAAR', fDeparture: 'VERTREKDATUM', fReturn: 'RETOURDATUM', fPax: 'PASSAGIERS',
    fName: 'NAAM', fEmail: 'E-MAIL', fPhone: 'TELEFOONNUMMER', fNote: 'OPMERKING',
    phFrom: 'Vertrekplaats', phTo: 'Bestemming', phName: 'Voor- en achternaam', phEmail: 'jij@voorbeeld.nl',
    phPhone: '+31 6 12345678', phNote: 'Bijvoorbeeld gewenste vertrektijd, bagage of huisdieren',
    phNoteLeg: 'Bijvoorbeeld bagage, huisdieren of een vraag over de vlucht',
    wantReturn: 'Ik wil ook een retourvlucht', sendRequest: 'Verstuur aanvraag',
    requestNote: 'Je aanvraag is vrijblijvend. Je ontvangt eerst een voorstel; pas na jouw akkoord wordt de vlucht geboekt. Lees onze <a href="/privacy" target="_blank" rel="noopener">privacyverklaring</a>.',
    requestSent: 'Aanvraag verstuurd', oneWay: 'Enkele reis', roundTrip: 'Retour', out: 'heen', back: 'terug',
    doneThanksRequest: 'Bedankt, {name}! We hebben je aanvraag goed ontvangen.', doneThanksReservation: 'Bedankt, {name}! We hebben je reservering goed ontvangen.',
    doneYourRequest: 'JE AANVRAAG', doneYourReservation: 'JE RESERVERING', doneNext: 'WAT GEBEURT ER NU?', doneSeeLegs: 'Bekijk empty legs →',
    dRoute: 'Route', dTrip: 'Reis', dDeparture: 'Vertrek', dOut: 'Heen', dBack: 'Terug', dPax: 'Passagiers', dPlane: 'Toestel', dPrice: 'Prijs', dTotal: 'Totaal', dEmail: 'Bevestiging naar',
    doneNextRequest: ['We zoeken passende toestellen voor jouw reis.', 'Je ontvangt zo snel mogelijk een voorstel per e-mail.', 'Pas als jij akkoord gaat, wordt de vlucht geboekt.'],
    doneNextReservation: ['We vragen de operator om de vlucht te bevestigen.', 'Je ontvangt de bevestiging zo snel mogelijk per e-mail.', 'Daarna nemen we de laatste details met je door.'],
    emptyLeg: 'EMPTY LEG', anyDate: 'Elke datum', legsFound: '{n} EMPTY LEGS GEVONDEN',
    noLegFound: 'Geen empty leg gevonden',
    noLegText: 'Er vliegt op dit moment geen lege vlucht die bij je zoekopdracht past. We kunnen wel een nieuwe vlucht voor je aanvragen.',
    requestNew: 'Vraag een nieuwe vlucht aan', reserveLeg: 'Reserveer deze empty leg',
    reserveNote: 'Je reservering is pas definitief na bevestiging door de operator. Routes en tijden kunnen tot vlak voor vertrek wijzigen. Lees onze <a href="/privacy" target="_blank" rel="noopener">privacyverklaring</a>.',
    tooMany: 'Dit toestel heeft plaats voor maximaal {n} passagiers.',
    reservationSent: 'Reservering verstuurd',
    share: 'Delen', shareLabel: 'Deel deze vlucht', departure: 'VERTREK', paxLabel: 'PASSAGIERS',
    aboutFlight: 'OVER DEZE VLUCHT', aircraft: 'Toestel', cls: 'Klasse', duration: 'Vluchtduur', distance: 'Afstand',
    normalPrice: 'Normale prijs', youSave: 'Je bespaart', perPerson: 'Prijs per persoon', withPax: 'bij {n} passagiers',
    perPersonShort: '{price} per persoon', terms: 'VOORWAARDEN', ppCard: '{price} p.p.', wholePlane: 'voor het hele vliegtuig',
    term1Title: 'Bevestiging door de operator.', term1: 'Een empty leg is pas definitief na bevestiging door de operator.',
    term2Title: 'Afhankelijk van de oorspronkelijke vlucht.', term2: 'Als de oorspronkelijke vlucht wijzigt, kan ook deze vlucht veranderen of vervallen.',
    reserve: 'RESERVEER ›', mapFailed: 'De kaart kon niet worden geladen.', photos: "Foto's",
    normally: 'normaal {price}', shareWhatsApp: 'Deel via WhatsApp', copyLink: 'Kopieer link', linkCopied: 'Link gekopieerd ✓',
    moreOptions: 'Meer opties', copyThisLink: 'Kopieer deze link:',
    searchLegs: 'Zoek empty legs', requestFlight: 'Vraag deze vlucht aan',
    on: 'Op {date}', flight1: '1 vlucht', flightsN: '{n} vluchten',
    noLegsOnDay: 'Geen empty legs op {date}. Deze vliegen in de week eromheen.',
    weekAround: 'Een week rondom je datum', legs1: 'empty leg', legsN: 'empty legs', ofTotal: ' van de {n}',
    noLegsAround: 'Geen empty legs rond {date}', noLegsRoute: 'Geen empty legs op deze route', noLegsNow: 'Op dit moment geen empty legs',
    noLegsLead: 'Vraag een nieuwe vlucht aan, dan sturen we je een voorstel op maat.', requestAFlight: 'Vraag een vlucht aan',
    messageSent: 'Bericht verstuurd', thanks: 'Bedankt, {name}. We reageren zo snel mogelijk via {email}.',
    chooseDate: 'Kies een datum', prevMonth: 'Vorige maand', nextMonth: 'Volgende maand', clearDate: 'Datum wissen', timeOfDay: 'Tijdstip', timeOptional: 'optioneel', timePh: 'bijv. 14:30', timeAny: 'Geen voorkeur', timeBad: 'Vul een tijd in zoals 14:30', timeList: 'Toon tijden', timeDone: 'Klaar',
    vRequired: 'Vul dit veld in.', vSelect: 'Kies een optie.', vCheck: 'Vink dit vakje aan.',
    vEmail: 'Vul een geldig e-mailadres in, bijv. naam@voorbeeld.nl.', vDateMin: 'Kies een datum vanaf {date}.',
    vInvalid: 'Controleer dit veld.',
    splitSummary: 'Deel de kosten', splitFrom: 'vanaf {price} p.p.',
    togetherTitle: 'Vlieg je samen?', togetherSub: 'Met {n} betaal je {price} p.p. Stuur de vlucht naar je reisgenoten.', togetherBtn: 'Stuur via WhatsApp',
    togetherMsg: 'Zin om mee te gaan? ✈️\nPrivéjet {route}\n{when} · {plane}\nMet {n} betalen we {pp} p.p. (hele jet {price})\n{url}',
    splitTitle: 'DEEL DE KOSTEN', splitWith: 'Met {n}', splitNote: 'De prijs van {price} geldt voor het hele toestel',
    comboOut: 'HEEN', comboBack: 'TERUG', comboReserve: 'RESERVEER BEIDE ›', comboBadge: 'RETOUR', comboYourTrip: 'JE RETOUR',
    comboLead: '2 empty legs · {price} totaal · tot {n} passagiers', comboSubmit: 'Reserveer beide vluchten · {price}',
    returns1: 'retour', returnsN: 'retouren', noReturns: 'Geen retouren op deze route',
    popularFrom: 'Amsterdam', popularTo: ['Londen', 'Nice', 'Ibiza', 'Cannes', 'Genève', 'Parijs'],
    fromCities: ['Amsterdam', 'Rotterdam', 'Antwerpen', 'Brussel'],
    toCities: ['Nice', 'Cannes', 'Ibiza', 'Palma de Mallorca', 'Genève', 'Parijs', 'Milaan', 'Málaga', 'Olbia', 'Mykonos', 'Sion', 'Zürich']
  }
};

function t(key, vars){
  let s = STRINGS[LANG][key];
  if (s === undefined) s = STRINGS.en[key];
  if (s === undefined) return key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  return s;
}
// "1 passenger", "4 passengers"
function paxText(n){ n = +n || 1; return t('paxCount', { n, word: t(n === 1 ? 'passenger' : 'passengers') }); }
// "€6,500" in English, "€6.500" in Dutch
function euro(n){ return '€' + Math.round(n).toLocaleString(LOCALE); }

// optional time next to a date: '' (no preference) or a time such as '09:30'
function timeText(v){
  return /^\d{2}:\d{2}$/.test(v || '') ? v : '';
}
// what a visitor types ("930", "9.30", "14:5", "9") as "09:30", or '' when it is no time of day
function normalizeTime(s){
  const v = String(s || '').trim().replace(/\s*(u|uur|h)$/i, '');
  let h, min;
  if (/^\d{1,4}$/.test(v)) {                       // "9", "14", "930", "1430"
    h = v.length <= 2 ? v : v.slice(0, v.length - 2);
    min = v.length <= 2 ? '0' : v.slice(-2);
  } else {
    const m = v.match(/^(\d{1,2})\s*[:.,hu]\s*(\d{1,2})$/);   // "9:30", "14.30", "14u30"
    if (!m) return '';
    [, h, min] = m;
  }
  if (+h > 23 || +min > 59) return '';
  return String(+h).padStart(2, '0') + ':' + String(+min).padStart(2, '0');
}
