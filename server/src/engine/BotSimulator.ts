import { AVATARS, INTEREST_OPTIONS, type AvatarId } from '@pitstop/shared';

export interface BotProfile {
  nickname: string;
  realName: string;
  contact: string;
  avatarId: AvatarId;
  accuracy: number;        // 0.45 .. 0.90
  minDelayRatio: number;   // fraction of question duration
  maxDelayRatio: number;
  interests: string[];
  asksQuestion: boolean;
  leavesLead: boolean;
  marketingConsent: boolean;
}

const BOT_POOL: Omit<BotProfile, 'avatarId'>[] = [
  {
    nickname: 'AsyncCat',
    realName: 'Артём Волков',
    contact: '@artem_volkov_dev',
    accuracy: 0.86,
    minDelayRatio: 0.14,
    maxDelayRatio: 0.42,
    interests: ['internship', 'backend'],
    asksQuestion: true,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'PostgresPro',
    realName: 'Елизавета Соколова',
    contact: 'liza.sokolova@unn.ru',
    accuracy: 0.82,
    minDelayRatio: 0.18,
    maxDelayRatio: 0.50,
    interests: ['backend', 'data'],
    asksQuestion: true,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'KubePilot',
    realName: 'Дмитрий Морозов',
    contact: '@d_morozov_it',
    accuracy: 0.78,
    minDelayRatio: 0.16,
    maxDelayRatio: 0.55,
    interests: ['internship', 'backend'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'PixelFox',
    realName: 'София Лебедева',
    contact: '@sofia_frontend',
    accuracy: 0.74,
    minDelayRatio: 0.20,
    maxDelayRatio: 0.60,
    interests: ['frontend', 'internship'],
    asksQuestion: true,
    leavesLead: true,
    marketingConsent: false,
  },
  {
    nickname: 'RustTurbo',
    realName: 'Иван Кузнецов',
    contact: 'ivan.kuznetsov@ya.ru',
    accuracy: 0.88,
    minDelayRatio: 0.12,
    maxDelayRatio: 0.38,
    interests: ['backend'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'NeuralWave',
    realName: 'Алина Петрова',
    contact: '@alina_ml_nn',
    accuracy: 0.70,
    minDelayRatio: 0.25,
    maxDelayRatio: 0.68,
    interests: ['data', 'internship'],
    asksQuestion: true,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'ZeroBug',
    realName: 'Максим Орлов',
    contact: '@max_orlov_qa',
    accuracy: 0.66,
    minDelayRatio: 0.28,
    maxDelayRatio: 0.72,
    interests: ['backend', 'product'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: false,
  },
  {
    nickname: 'DockerRex',
    realName: 'Никита Смирнов',
    contact: 'n.smirnov@mail.ru',
    accuracy: 0.76,
    minDelayRatio: 0.22,
    maxDelayRatio: 0.58,
    interests: ['internship'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'ByteRunner',
    realName: 'Полина Захарова',
    contact: '@polina_z_dev',
    accuracy: 0.62,
    minDelayRatio: 0.30,
    maxDelayRatio: 0.78,
    interests: ['frontend'],
    asksQuestion: false,
    leavesLead: false, // simulates anonymous player
    marketingConsent: false,
  },
  {
    nickname: 'CacheKing',
    realName: 'Егор Фёдоров',
    contact: '@egor_highload',
    accuracy: 0.80,
    minDelayRatio: 0.15,
    maxDelayRatio: 0.48,
    interests: ['backend', 'demo'],
    asksQuestion: true,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'VibeCoder',
    realName: 'Ксения Романова',
    contact: 'ksenia.r@gmail.com',
    accuracy: 0.58,
    minDelayRatio: 0.32,
    maxDelayRatio: 0.80,
    interests: ['product'],
    asksQuestion: false,
    leavesLead: false,
    marketingConsent: false,
  },
  {
    nickname: 'GoFast',
    realName: 'Роман Белов',
    contact: '@roman_golang',
    accuracy: 0.84,
    minDelayRatio: 0.14,
    maxDelayRatio: 0.45,
    interests: ['backend', 'internship'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: true,
  },
  {
    nickname: 'SQLWizard',
    realName: 'Виктория Павлова',
    contact: '@vika_data',
    accuracy: 0.72,
    minDelayRatio: 0.24,
    maxDelayRatio: 0.64,
    interests: ['data'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: false,
  },
  {
    nickname: 'CloudDrift',
    realName: 'Денис Егоров',
    contact: 'denis.egorov@ya.ru',
    accuracy: 0.68,
    minDelayRatio: 0.26,
    maxDelayRatio: 0.70,
    interests: ['demo', 'backend'],
    asksQuestion: false,
    leavesLead: true,
    marketingConsent: true,
  },
];

export const BOT_SAMPLE_QUESTIONS = [
  'Какой стек сейчас основной в высоконагруженных сервисах вашей команды?',
  'Можно ли попасть на летнюю стажировку со 2–3 курса без коммерческого опыта?',
  'Как у вас устроены нагрузочные тесты перед релизом крупных фич?',
  'Используете ли вы Go или Python для новых микросервисов?',
  'Есть ли у вас удалённый или гибридный формат для джунов из Нижнего Новгорода?',
];

export function pickBotProfiles(count: number, existingNicknames: Set<string>): BotProfile[] {
  const result: BotProfile[] = [];
  const shuffled = [...BOT_POOL].sort(() => Math.random() - 0.5);

  for (let i = 0; i < count; i++) {
    const base = shuffled[i % shuffled.length];
    let nick = base.nickname;
    let suffix = 2;
    while (existingNicknames.has(nick.toLowerCase())) {
      nick = `${base.nickname}_${suffix++}`;
    }
    existingNicknames.add(nick.toLowerCase());
    const avatar = AVATARS[(i + Math.floor(Math.random() * AVATARS.length)) % AVATARS.length];
    const validInterests = base.interests.filter((id) =>
      INTEREST_OPTIONS.some((opt) => opt.id === id),
    );
    result.push({
      ...base,
      nickname: nick,
      avatarId: avatar.id,
      interests: validInterests.length > 0 ? validInterests : ['backend'],
    });
  }

  return result;
}
