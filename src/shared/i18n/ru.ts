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
    title: 'Поиски',
    newSearch: 'Новый поиск',
    play: (name) => `Искать «${name}» в Threads`,
    stop: (name) => `Остановить поиск «${name}»`,
    delete: (name) => `Удалить «${name}»`,
    show: 'Показать боковую панель',
    hide: 'Скрыть боковую панель',
    resize: 'Изменить ширину боковой панели',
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
    ai: 'ИИ-фильтр',
    llmKey: 'API-ключ DeepSeek',
    llmKeyPlaceholder: 'sk-…',
    llmKeySavedPlaceholder: 'Ключ сохранён. Введите новый, чтобы заменить его.',
    llmKeyHint: 'ИИ использует этот ключ, чтобы сравнивать посты с вашими предпочтениями. Ключ хранится в зашифрованном виде на этом Mac.',
    saveKey: 'Сохранить',
    removeKey: 'Удалить',
    keySaved: 'API-ключ сохранён.',
    keyRemoved: 'API-ключ удалён.',
  },
  menu: {
    settings: 'Настройки…',
    view: 'Вид',
    toggleSidebar: 'Показать или скрыть боковую панель',
  },
  searchDialog: {
    title: 'Новый поиск',
    nameLabel: 'Название',
    placeholder: 'Например, electron',
    cancel: 'Отмена',
    add: 'Добавить',
  },
  deleteDialog: {
    title: (name) => `Удалить «${name}»?`,
    message: 'Поиск и все его сохранённые посты будут удалены. Это действие нельзя отменить.',
    cancel: 'Отмена',
    confirm: 'Удалить',
  },
  filterBar: {
    title: 'Фильтры',
    show: 'Показать фильтры',
    hide: 'Скрыть фильтры',
    resize: 'Изменить ширину панели фильтров',
    noSearch: 'Выберите поиск, чтобы настроить его фильтры.',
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
    allTime: 'Все',
    preference: 'Предпочтения',
    preferencePlaceholder: 'Например: практические советы по TypeScript, без вакансий',
    preferenceHint: 'Опишите, какие публикации вы хотите видеть. ИИ сравнивает с этим описанием каждую публикацию.',
  },
  results: {
    noSearch: 'Выберите поиск и нажмите кнопку запуска, чтобы собрать посты из Threads.',
    waiting: (name) => `Ожидание постов для «${name}»…`,
    loading: (name) => `Загрузка постов для «${name}»…`,
    empty: (name) =>
      `У поиска «${name}» пока нет постов. Нажмите кнопку запуска, чтобы собрать посты из Threads.`,
    count: posts,
    crawling: (count) => `${posts(count)}. Сбор продолжается: нажмите «Стоп», чтобы завершить.`,
    listLabel: (name) => `Посты для ${name}`,
    noText: 'У этого результата нет текста.',
    openPost: 'Открыть пост',
    likes: (count) =>
      plural('ru', count, {
        one: `${count} отметка «Нравится»`,
        few: `${count} отметки «Нравится»`,
        many: `${count} отметок «Нравится»`,
        other: `${count} отметки «Нравится»`,
      }),
    replies: (count) =>
      plural('ru', count, {
        one: `${count} ответ`,
        few: `${count} ответа`,
        many: `${count} ответов`,
        other: `${count} ответа`,
      }),
    // "Скрыто старых постов: N" avoids agreeing the words with the number.
    hidden: (count) => `Скрыто старых постов: ${count}`,
    noneInRange: (name) =>
      `У поиска «${name}» нет постов за этот период. Выберите период подлиннее, чтобы увидеть более старые.`,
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
    loadSearchesFailed: (reason) => `Не удалось загрузить поиски: ${reason}`,
    saveSearchFailed: (reason) => `Не удалось сохранить поиск: ${reason}`,
    saveFiltersFailed: (reason) => `Не удалось сохранить фильтры: ${reason}`,
    loadPostsFailed: (reason) => `Не удалось загрузить посты поиска: ${reason}`,
    deletePostFailed: (reason) => `Не удалось удалить пост: ${reason}`,
    searchDeleted: (name) => `Поиск «${name}» удалён.`,
    deleteSearchFailed: (reason) => `Не удалось удалить поиск: ${reason}`,
    restorePostFailed:
      'Не удалось восстановить пост. Возможно, его поиск удалён или сбор сохранил пост заново.',
  },
  errors: {
    chromeNotFound:
      'Не удалось найти Google Chrome. Установите Chrome и повторите попытку.',
    chromeLaunchFailed: 'Не удалось запустить Chrome. Повторите попытку.',
    chromeConnectFailed: (port) =>
      `Не удалось подключиться к Chrome через порт ${port}. Закройте окно Chrome, открытое приложением, и повторите попытку.`,
    searchMissing: 'Этот поиск больше не существует.',
    tabClosed: 'Вкладка поиска закрыта, поэтому сбор завершён.',
    tabClosedBeforeResults: 'Вкладка поиска закрыта до загрузки результатов.',
  },
}
