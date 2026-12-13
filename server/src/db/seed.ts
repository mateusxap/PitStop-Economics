import type { EventConfig } from '@pitstop/shared';

export function createDefaultDemoEvent(): EventConfig {
  return {
    id: 'evt-technolab-backend',
    code: 'PITSTOP',
    branding: {
      companyName: 'ТехноЛаб',
      eventTitle: 'Как устроен высоконагруженный Backend',
      accentColor: '#06B6D4',
      secondaryColor: '#3B82F6',
      prizeTitle: 'Фирменный худи + фаст-трек на стажировку',
      prizeDescription:
        'Топ-3 личного зачёта получают фирменный мерч-бокс, а все участники с контактом — стикерпак и приглашение на техническое интервью без скрининга.',
      logoText: 'ТЛ',
    },
    autopilot: true,
    autoFillBots: true,
    showSubtitles: true,
    minGridSize: 12,
    timingPreset: 'pitch',
    createdAt: new Date().toISOString(),
    questions: [
      // === PIT-STOP 1: БЛИЦ (3 вопроса, x1) ===
      {
        id: 'q-blitz-1',
        roundIndex: 1,
        roundTitle: 'Пит-стоп 1 · Блиц',
        kind: 'blitz',
        prompt: 'Какой инструмент ставят ПЕРЕД базой данных, чтобы выдержать 50 000 чтений в секунду?',
        options: [
          { id: 'a', label: 'In-memory кэш (Redis / Memcached)' },
          { id: 'b', label: 'Запись всех запросов в CSV-файл' },
          { id: 'c', label: 'Таймаут 30 секунд на каждый запрос' },
          { id: 'd', label: 'Отключение индексов в таблицах' },
        ],
        correctOptionId: 'a',
        explanation:
          'Redis обслуживает сотни тысяч чтений/сек из оперативной памяти с задержкой < 1 мс, снимая пиковую нагрузку с PostgreSQL.',
        basePoints: 100,
        multiplier: 1,
      },
      {
        id: 'q-blitz-2',
        roundIndex: 1,
        roundTitle: 'Пит-стоп 1 · Блиц',
        kind: 'blitz',
        prompt: 'Зачем в высоконагруженных системах используют брокер сообщений (Kafka / RabbitMQ)?',
        options: [
          { id: 'a', label: 'Чтобы рисовать графики в браузере' },
          { id: 'b', label: 'Для сглаживания пиков и асинхронной обработки задач' },
          { id: 'c', label: 'Для шифрования Wi-Fi роутера в офисе' },
          { id: 'd', label: 'Чтобы отказаться от протокола HTTP навсегда' },
        ],
        correctOptionId: 'b',
        explanation:
          'Очередь развязывает сервисы: API мгновенно отвечает пользователю, а воркеры спокойно обрабатывают всплеск нагрузки.',
        basePoints: 100,
        multiplier: 1,
      },
      {
        id: 'q-blitz-3',
        roundIndex: 1,
        roundTitle: 'Пит-стоп 1 · Блиц',
        kind: 'blitz',
        prompt: 'Какой HTTP-статус корректно вернуть клиенту, который превысил лимит запросов (Rate Limit)?',
        options: [
          { id: 'a', label: '200 OK' },
          { id: 'b', label: '404 Not Found' },
          { id: 'c', label: '429 Too Many Requests' },
          { id: 'd', label: '502 Bad Gateway' },
        ],
        correctOptionId: 'c',
        explanation:
          'Код 429 Too Many Requests сигнализирует клиенту сбавить темп, обычно вместе с заголовком Retry-After.',
        basePoints: 100,
        multiplier: 1,
      },

      // === PIT-STOP 2: НАЙДИ БАГ (2 фрагмента кода, x1) ===
      {
        id: 'q-bug-1',
        roundIndex: 2,
        roundTitle: 'Пит-стоп 2 · Найди баг',
        kind: 'find_bug',
        prompt: 'В этом Python-обработчике заказов спрятана критическая уязвимость. Тапните на строку с багом!',
        codeLanguage: 'python',
        codeLines: [
          'def get_user_orders(db, user_id: str):',
          '    if not user_id:',
          '        return []',
          '    sql = f"SELECT * FROM orders WHERE user_id = \'{user_id}\'"',
          '    return db.execute(sql).fetchall()',
        ],
        bugLineIndex: 3,
        explanation:
          'Строка 4: классическая SQL-инъекция через f-строку! Нужно передавать параметры отдельно: db.execute("... WHERE user_id = %s", (user_id,)).',
        basePoints: 150,
        multiplier: 1,
      },
      {
        id: 'q-bug-2',
        roundIndex: 2,
        roundTitle: 'Пит-стоп 2 · Найди баг',
        kind: 'find_bug',
        prompt: 'Сервис начисления бонусов теряет деньги при одновременных запросах. В какой строке проблема?',
        codeLanguage: 'typescript',
        codeLines: [
          'async function addBonus(userId: string, amount: number) {',
          '  const balance = await repo.getBalance(userId);',
          '  const updated = balance + amount;',
          '  await repo.setBalance(userId, updated); // без транзакции и lock',
          '  return updated;',
          '}',
        ],
        bugLineIndex: 3,
        explanation:
          'Строка 4: состояние гонки (Race Condition)! Два параллельных запроса прочитают старый баланс и перезапишут друг друга — нужен атомарный UPDATE balance = balance + $1.',
        basePoints: 150,
        multiplier: 1,
      },

      // === PIT-STOP 3: КОМАНДНЫЙ ШТУРМ (2 вопроса, x1) ===
      {
        id: 'q-team-1',
        roundIndex: 3,
        roundTitle: 'Пит-стоп 3 · Командный штурм',
        kind: 'team_storm',
        prompt: 'Болид вашей команды едет по доле верных ответов! Что такое «горизонтальное масштабирование»?',
        options: [
          { id: 'a', label: 'Добавление новых серверов (нод) в кластер' },
          { id: 'b', label: 'Покупка монитора с широким экраном' },
          { id: 'c', label: 'Замена процессора на более мощный в одном сервере' },
          { id: 'd', label: 'Сжатие всех картинок в формат WebP' },
        ],
        correctOptionId: 'a',
        explanation:
          'Горизонтальное масштабирование (Scale-out) — добавление новых узлов за балансировщиком; оно почти не упирается в потолок железа.',
        basePoints: 120,
        multiplier: 1,
      },
      {
        id: 'q-team-2',
        roundIndex: 3,
        roundTitle: 'Пит-стоп 3 · Командный штурм',
        kind: 'team_storm',
        prompt: 'Почему для живых игр на 300 человек в зале лучше WebSocket, чем опрос сервера каждую секунду?',
        options: [
          { id: 'a', label: 'WebSocket не требует браузера' },
          { id: 'b', label: 'Постоянное соединение даёт мгновенную доставку и минимум трафика' },
          { id: 'c', label: 'WebSocket автоматически ускоряет Wi-Fi в здании' },
          { id: 'd', label: 'HTTP вообще не работает на смартфонах' },
        ],
        correctOptionId: 'b',
        explanation:
          'Одно постоянное соединение WebSocket передаёт крошечные события без лишних HTTP-заголовков — идеально для слабого Wi-Fi в зале!',
        basePoints: 120,
        multiplier: 1,
      },

      // === ФИНАЛ «БОЛЬШОЙ ЗАЕЗД» (2 вопроса: x2 и x3) ===
      {
        id: 'q-finale-1',
        roundIndex: 4,
        roundTitle: 'Финал · Большой заезд (×2)',
        kind: 'finale',
        prompt: 'Очки УДВОЕНЫ (×2)! Какая метрика честнее показывает опыт «пострадавших» пользователей под нагрузкой?',
        options: [
          { id: 'a', label: 'Среднее время ответа (Average)' },
          { id: 'b', label: '99-й перцентиль задержки (p99 latency)' },
          { id: 'c', label: 'Минимальное время ответа (Min)' },
          { id: 'd', label: 'Общее число строк кода в проекте' },
        ],
        correctOptionId: 'b',
        explanation:
          'Среднее скрывает «хвост» тормозов, а p99 показывает, насколько быстро работает сервис для 99% запросов без исключений.',
        basePoints: 120,
        multiplier: 2,
      },
      {
        id: 'q-finale-2',
        roundIndex: 4,
        roundTitle: 'Финал · Решающий рывок (×3)',
        kind: 'finale',
        prompt: 'ТРОЙНЫЕ ОЧКИ (×3)! Какой паттерн защищает систему от каскадного падения, когда один микросервис «завис»?',
        options: [
          { id: 'a', label: 'Бесконечный цикл повторных запросов без пауз' },
          { id: 'b', label: 'Circuit Breaker (предохранитель) + таймауты' },
          { id: 'c', label: 'Увеличение размера шрифта в логах' },
          { id: 'd', label: 'Хранение паролей в открытом виде' },
        ],
        correctOptionId: 'b',
        explanation:
          'Circuit Breaker временно «размыкает цепь» к проблемному сервису, не давая очередям и потокам положить всю платформу.',
        basePoints: 130,
        multiplier: 3,
      },

      // === ФИНИШНАЯ ПРЯМАЯ: ДУЭЛЬ ТОП-5 (2 вопроса) ===
      {
        id: 'q-duel-1',
        roundIndex: 5,
        roundTitle: 'Финишная прямая · Дуэль Топ-5',
        kind: 'duel',
        prompt: 'Дуэль Топ-5 (раунд 1/2): Какая структура данных чаще всего лежит в основе индекса в PostgreSQL?',
        options: [
          { id: 'a', label: 'B-Tree (сбалансированное дерево)' },
          { id: 'b', label: 'Односвязный список' },
          { id: 'c', label: 'Стек LIFO' },
          { id: 'd', label: 'Случайный массив строк' },
        ],
        correctOptionId: 'a',
        explanation:
          'B-Tree обеспечивает поиск и диапазонные запросы за O(log N) и является индексом по умолчанию в PostgreSQL.',
        basePoints: 160,
        multiplier: 2,
      },
      {
        id: 'q-duel-2',
        roundIndex: 5,
        roundTitle: 'Финишная прямая · Дуэль Топ-5',
        kind: 'duel',
        prompt: 'Финальный вопрос дуэли (раунд 2/2): Что гарантирует свойство «I» (Isolation) в ACID-транзакциях?',
        options: [
          { id: 'a', label: 'Мгновенное сжатие резервных копий' },
          { id: 'b', label: 'Параллельные транзакции не искажают промежуточные результаты друг друга' },
          { id: 'c', label: 'Автоматический перевод SQL на английский' },
          { id: 'd', label: 'Бесплатный облачный хостинг' },
        ],
        correctOptionId: 'b',
        explanation:
          'Isolation изолирует конкурентные транзакции, предотвращая грязное чтение и потерю обновлений.',
        basePoints: 180,
        multiplier: 2,
      },
    ],
  };
}
