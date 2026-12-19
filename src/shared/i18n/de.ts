import type { Messages } from './en'
import { plural } from './plural'

const posts = (count: number): string =>
  plural('de', count, { one: `${count} Beitrag`, other: `${count} Beiträge` })

/** The German messages. Addresses the reader informally, with "du". */
export const de: Messages = {
  appBar: {
    label: 'Bereiche',
    searches: 'Suchen',
    assistant: 'Assistent',
    settings: 'Einstellungen',
  },
  sidebar: {
    title: 'Suchen',
    newSearch: 'Neue Suche',
    play: (name) => `Threads nach „${name}“ durchsuchen`,
    stop: (name) => `Suche nach „${name}“ beenden`,
    delete: (name) => `„${name}“ löschen`,
    show: 'Seitenleiste einblenden',
    hide: 'Seitenleiste ausblenden',
    resize: 'Größe der Seitenleiste ändern',
  },
  settings: {
    title: 'Einstellungen',
    done: 'Fertig',
    general: 'Allgemein',
    language: 'Sprache',
    systemLanguage: 'Systemsprache',
    appearance: 'Erscheinungsbild',
    system: 'System',
    light: 'Hell',
    dark: 'Dunkel',
    appearanceHint: 'System folgt dem hellen oder dunklen Erscheinungsbild deines Macs.',
    about: 'Über',
    version: (version) => `Version ${version}`,
    builtWith: 'Erstellt mit',
    saveFailed: (reason) => `Die Einstellung konnte nicht gespeichert werden: ${reason}`,
    ai: 'KI-Filter',
    llmKey: 'DeepSeek-API-Schlüssel',
    llmKeyPlaceholder: 'sk-…',
    llmKeySavedPlaceholder: 'Schlüssel gespeichert. Gib einen neuen ein, um ihn zu ersetzen.',
    llmKeyHint: 'Die KI nutzt diesen Schlüssel, um Beiträge mit deiner Präferenz zu vergleichen. Der Schlüssel wird verschlüsselt und bleibt auf diesem Mac.',
    saveKey: 'Sichern',
    removeKey: 'Entfernen',
    keySaved: 'API-Schlüssel gespeichert.',
    keyRemoved: 'API-Schlüssel entfernt.',
  },
  menu: {
    settings: 'Einstellungen …',
    view: 'Darstellung',
    toggleSidebar: 'Seitenleiste ein-/ausblenden',
  },
  searchDialog: {
    title: 'Neue Suche',
    nameLabel: 'Name',
    placeholder: 'Zum Beispiel electron',
    cancel: 'Abbrechen',
    add: 'Hinzufügen',
  },
  deleteDialog: {
    title: (name) => `„${name}“ löschen?`,
    message:
      'Die Suche und alle gespeicherten Beiträge werden gelöscht. Das kann nicht rückgängig gemacht werden.',
    cancel: 'Abbrechen',
    confirm: 'Löschen',
  },
  filterBar: {
    title: 'Filter',
    show: 'Filter einblenden',
    hide: 'Filter ausblenden',
    resize: 'Größe der Filter ändern',
    noSearch: 'Wähle eine Suche aus, um ihre Filter festzulegen.',
    query: 'Suchbegriff',
    filter: 'Filter',
    top: 'Top',
    recent: 'Neueste',
    profiles: 'Profile',
    period: 'Zeitraum',
    day: '1 Tag',
    threeDays: '3 Tage',
    week: '7 Tage',
    month: '1 Monat',
    allTime: 'Alle',
    preference: 'Vorlieben',
    preferencePlaceholder: 'Zum Beispiel: praktische Tipps zu TypeScript, keine Stellenanzeigen',
    preferenceHint: 'Beschreibe die Beiträge, die du sehen möchtest. Die KI vergleicht jeden Beitrag damit.',
  },
  results: {
    noSearch:
      'Wähle eine Suche aus und klicke auf ihre Play-Taste, um Threads zu durchsuchen.',
    waiting: (name) => `Warte auf Beiträge für „${name}“ …`,
    loading: (name) => `Beiträge für „${name}“ werden geladen …`,
    empty: (name) =>
      `„${name}“ hat noch keine Beiträge. Klicke auf ihre Play-Taste, um Threads zu durchsuchen.`,
    count: posts,
    crawling: (count) => `${posts(count)}. Die Suche läuft weiter: Klicke zum Beenden auf Stopp.`,
    listLabel: (name) => `Beiträge für ${name}`,
    noText: 'Dieser Treffer hat keinen Text.',
    openPost: 'Beitrag öffnen',
    likes: (count) => `${count}-mal „Gefällt mir“`,
    replies: (count) =>
      plural('de', count, { one: `${count} Antwort`, other: `${count} Antworten` }),
    hidden: (count) =>
      plural('de', count, {
        one: `${count} älterer Beitrag ausgeblendet`,
        other: `${count} ältere Beiträge ausgeblendet`,
      }),
    noneInRange: (name) =>
      `„${name}“ hat keine Beiträge in diesem Zeitraum. Wähle einen längeren Zeitraum, um ältere zu sehen.`,
    deletePost: 'Beitrag löschen',
    postDeleted: 'Beitrag gelöscht.',
    undo: 'Rückgängig',
    dismiss: 'Ausblenden',
  },
  status: {
    threadsOpen: 'Threads ist in Chrome geöffnet.',
    crawlStopped: (query, found, saved) =>
      `Suche nach „${query}“ beendet. ${posts(found)} gefunden, davon ${saved} neu und gespeichert.`,
    loadSearchesFailed: (reason) => `Deine Suchen konnten nicht geladen werden: ${reason}`,
    saveSearchFailed: (reason) => `Die Suche konnte nicht gespeichert werden: ${reason}`,
    saveFiltersFailed: (reason) => `Die Filter konnten nicht gespeichert werden: ${reason}`,
    loadPostsFailed: (reason) =>
      `Die Beiträge der Suche konnten nicht geladen werden: ${reason}`,
    deletePostFailed: (reason) => `Der Beitrag konnte nicht gelöscht werden: ${reason}`,
    searchDeleted: (name) => `„${name}“ wurde gelöscht.`,
    deleteSearchFailed: (reason) => `Die Suche konnte nicht gelöscht werden: ${reason}`,
    restorePostFailed:
      'Der Beitrag konnte nicht wiederhergestellt werden. Vielleicht wurde seine Suche gelöscht oder ein Suchlauf hat ihn erneut gespeichert.',
  },
  conversations: {
    title: 'Unterhaltungen',
    empty: 'Hier erscheinen deine Unterhaltungen mit dem Assistenten.',
    delete: (title: string) => `„${title}“ löschen`,
    deleteDialog: {
      title: (title: string) => `„${title}“ löschen?`,
      message: 'Die Unterhaltung wird gelöscht. Das lässt sich nicht rückgängig machen.',
    },
  },
  assistant: {
    title: 'Assistent',
    newConversation: 'Neue Unterhaltung',
    intro:
      'Bitte den Assistenten, Beiträge auf Threads zu finden oder zu liken. Er arbeitet in einem eigenen Chrome-Tab und fragt dich, bevor er einen Beitrag likt.',
    conversationLabel: 'Unterhaltung mit dem Assistenten',
    inputLabel: 'Nachricht an den Assistenten',
    placeholder: 'Zum Beispiel: Finde 10 aktuelle Beiträge über TypeScript',
    inputHint: 'Drücke Return zum Senden und Umschalt-Return für eine neue Zeile.',
    send: 'Senden',
    stop: 'Stoppen',
    working: 'Arbeitet …',
    you: 'Du',
    assistant: 'Assistent',
    stopped: 'Gestoppt.',
    failed: (reason: string) => `Der Assistent konnte nicht fertig werden: ${reason}`,
    activity: {
      search: (query: string) => `Threads nach „${query}“ durchsuchen`,
      read: 'Beiträge auf der Seite lesen',
      scroll: 'Für mehr Beiträge scrollen',
      collect: (query: string) => `Beiträge über „${query}“ sammeln`,
      findMatching: (query: string) => `Beiträge über „${query}“ finden, die zu deiner Beschreibung passen`,
      like: 'Einen Beitrag liken',
      other: (name: string) => `${name} ausführen`,
    },
    status: {
      running: 'Läuft',
      done: 'Erledigt',
      failed: 'Fehlgeschlagen',
      declined: 'Übersprungen',
    },
    foundPosts: 'Gefundene Beiträge',
    confirmTitle: 'Diesen Beitrag liken?',
    confirmNoText: 'Der Assistent hat den Text dieses Beitrags nicht gelesen.',
    like: 'Liken',
    dontLike: 'Nicht liken',
    allowed: 'Du hast das Liken erlaubt.',
    declined: 'Du hast dich gegen das Liken entschieden.',
    openPost: 'Beitrag öffnen',
  },
  errors: {
    chromeNotFound:
      'Google Chrome wurde nicht gefunden. Installiere Chrome und versuche es dann erneut.',
    chromeLaunchFailed: 'Chrome konnte nicht gestartet werden. Versuche es erneut.',
    chromeConnectFailed: (port) =>
      `Keine Verbindung zu Chrome auf Port ${port}. Beende das Chrome-Fenster der App und versuche es dann erneut.`,
    searchMissing: 'Diese Suche existiert nicht mehr.',
    tabClosed: 'Der Such-Tab wurde geschlossen, deshalb wurde die Suche beendet.',
    tabClosedBeforeResults:
      'Der Such-Tab wurde geschlossen, bevor die Ergebnisse geladen waren.',
  },
}
