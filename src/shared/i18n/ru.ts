import type { Messages } from './en'
import { plural } from './plural'

const posts = (count: number): string =>
  plural('ru', count, {
    one: `${count} пост`,
    few: `${count} поста`,
    many: `${count} постов`,
    other: `${count} поста`,
  })

/** The Russian messages. Addresses the reader formally, with "вы". */
export const ru: Messages = {
  sidebar: {
    title: 'Threads',
    newThread: 'Новый поиск',
    play: (name) => `Искать «${name}» в Threads`,
    stop: (name) => `Остановить поиск «${name}»`,
    delete: (name) => `Удалить «${name}»`,
    show: 'Показать боковую панель',
    hide: 'Скрыть боковую панель',
    settings: 'Настройки',
  },
  settings: {
    title: 'Настройки',
    done: 'Готово',
    general: 'Основные',
    language: 'Язык',
    systemLanguage: 'Системный',
    appearance: 'Оформление',
    system: 'Системное',
    light: 'Светлое',
    dark: 'Тёмное',
    appearanceHint: 'Системное оформление следует светлому или тёмному режиму вашего Mac.',
    about: 'О программе',
    version: (version) => `Версия ${version}`,
    builtWith: 'Создано с помощью',
    saveFailed: (reason) => `Не удалось сохранить настройку: ${reason}`,
  },
  menu: {
    settings: 'Настройки…',
    view: 'Вид',
    toggleSidebar: 'Показать или скрыть боковую панель',
  },
  searchDialog: {
    title: 'Новый поиск',
    threadLabel: 'Тред',
    placeholder: 'Например, electron',
    cancel: 'Отмена',
    add: 'Добавить',
  },
  deleteDialog: {
    title: (name) => `Удалить «${name}»?`,
    message: 'Тред и все сохранённые в нём посты будут удалены. Это действие нельзя отменить.',
    cancel: 'Отмена',
    confirm: 'Удалить',
  },
  filterBar: {
    title: 'Фильтры',
    show: 'Показать фильтры',
    hide: 'Скрыть фильтры',
    noThread: 'Выберите тред, чтобы настроить его фильтры.',
    query: 'Поисковый запрос',
    filter: 'Фильтр',
    top: 'Популярное',
    recent: 'Недавнее',
    profiles: 'Профили',
    period: 'Период',
    day: '1 день',
    threeDays: '3 дня',
    week: '7 дней',
    month: '1 месяц',
  },
  results: {
    noThread: 'Выберите тред и нажмите кнопку запуска, чтобы собрать посты из Threads.',
    waiting: (name) => `Ожидание постов для «${name}»…`,
    loading: (name) => `Загрузка постов для «${name}»…`,
    empty: (name) =>
      `В треде «${name}» пока нет постов. Нажмите кнопку запуска, чтобы собрать посты из Threads.`,
    count: posts,
    crawling: (count) => `${posts(count)}. Сбор продолжается: нажмите «Стоп», чтобы завершить.`,
    listLabel: (name) => `Посты для ${name}`,
    noText: 'У этого результата нет текста.',
    openPost: 'Открыть пост',
    // "Скрыто старых постов: N" avoids agreeing the words with the number.
    hidden: (count) => `Скрыто старых постов: ${count}`,
    noneInRange: (name) =>
      `В треде «${name}» нет постов за этот период. Выберите период подлиннее, чтобы увидеть более старые.`,
    deletePost: 'Удалить пост',
    postDeleted: 'Пост удалён.',
    undo: 'Отменить',
    dismiss: 'Скрыть',
  },
  status: {
    threadsOpen: 'Threads открыт в Chrome.',
    // "Найдено постов: N" avoids agreeing the verb with the number.
    crawlStopped: (query, found, saved) =>
      `Сбор по запросу «${query}» остановлен. Найдено постов: ${found}, из них новых и сохранённых: ${saved}.`,
    loadThreadsFailed: (reason) => `Не удалось загрузить треды: ${reason}`,
    saveThreadFailed: (reason) => `Не удалось сохранить тред: ${reason}`,
    saveFiltersFailed: (reason) => `Не удалось сохранить фильтры: ${reason}`,
    loadPostsFailed: (reason) => `Не удалось загрузить посты треда: ${reason}`,
    deletePostFailed: (reason) => `Не удалось удалить пост: ${reason}`,
    threadDeleted: (name) => `Тред «${name}» удалён.`,
    deleteThreadFailed: (reason) => `Не удалось удалить тред: ${reason}`,
    restorePostFailed:
      'Не удалось восстановить пост. Возможно, его тред удалён или сбор сохранил пост заново.',
  },
  errors: {
    chromeNotFound:
      'Не удалось найти Google Chrome. Установите Chrome в папку «Программы» и повторите попытку.',
    chromeLaunchFailed: 'Не удалось запустить Chrome. Повторите попытку.',
    chromeConnectFailed: (port) =>
      `Не удалось подключиться к Chrome через порт ${port}. Закройте окно Chrome, открытое приложением, и повторите попытку.`,
    threadMissing: 'Этот тред больше не существует.',
    tabClosed: 'Вкладка поиска закрыта, поэтому сбор завершён.',
    tabClosedBeforeResults: 'Вкладка поиска закрыта до загрузки результатов.',
  },
}
