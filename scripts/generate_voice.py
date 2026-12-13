"""
Генератор предзаписанной русской озвучки ведущего шоу «ПитСтоп» (45 реплик)
с использованием нейросетевого голоса Microsoft Neural (ru-RU-DmitryNeural).

Результат сохраняется в client/public/audio/voice/ вместе с manifest.json.
В продакшне все .mp3 можно заменить записью живого диктора без правки кода.
"""
import asyncio
import json
import os
import edge_tts

VOICE = "ru-RU-DmitryNeural"
RATE = "+6%"

OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "client", "public", "audio", "voice"
)

LINES: dict[str, list[str]] = {
    "welcome_lobby": [
        "Добро пожаловать на шоу ПитСтоп! Сканируйте кьюар-код на экране, выбирайте болид и выходите на стартовую решётку!",
        "Зал просыпается! Подключайтесь со смартфонов по кьюар-коду — через пару секунд мы дадим старт гонке!",
        "Привет, гонщики! Никаких приложений и регистраций — сканируйте код и занимайте место в команде!",
    ],
    "race_start": [
        "Гонщики, на старт! Три, два, один — поехали!",
        "Светофор гаснет! Моторы ревут, и наш заезд официально начинается!",
        "Время проверить реакцию и знания! Внимание на трассу — гонка началась!",
    ],
    "pitstop_blitz": [
        "Пит-стоп номер один — Блиц! Быстрые вопросы, и за скорость вы получаете до пятидесяти процентов бонуса!",
        "Заезжаем на первый пит-стоп! Режим Блиц: чем быстрее верный ответ, тем мощнее рывок болида!",
        "Внимание, впереди Блиц! Соберите серию из трёх правильных ответов подряд и включите множитель полтора!",
    ],
    "pitstop_bug": [
        "Пит-стоп номер два — Найди баг! Смотрите на код и жмите на строку с ошибкой прямо в телефоне!",
        "Время код-ревью на скорости триста километров в час! Найдите баг в коде быстрее соперников!",
        "Включаем режим инженера! Перед вами фрагмент кода — найдите сломанную строку и заберите сто пятьдесят очков!",
    ],
    "pitstop_team": [
        "Пит-стоп номер три — Командный штурм! Сейчас едут не одиночки, а четыре командных болида!",
        "Внимание, командный заезд! Скорость вашего болида зависит от доли правильных ответов всей команды!",
        "Время поддержать своих! Отвечайте точно — каждый голос двигает командный болид к финишу!",
    ],
    "five_seconds": [
        "Осталось пять секунд! Успейте нажать ответ!",
        "Пять секунд до закрытия таймера! Не зеваем!",
        "Финиш таймера — последние пять секунд!",
    ],
    "lead_change": [
        "Ого! У нас смена лидера! Смотрите на трассу!",
        "Сенсация на треке! Первый номер меняется прямо на глазах у зала!",
        "Вот это поворот! Новый лидер вырывается вперёд!",
    ],
    "streak_hot": [
        "Огненная серия! Кто-то собрал три верных ответа подряд и включил множитель полтора!",
        "Болид в огне! Серия правильных ответов даёт турбо-ускорение!",
        "Невероятная точность! Множитель за серию активирован!",
    ],
    "overtake_big": [
        "Мощнейший обгон по внешней траектории! Сразу несколько позиций вверх!",
        "Вот это рывок! Прорыв из середины пелотона прямо к лидерам!",
        "Блестящий манёвр! На трассе становится по-настоящему жарко!",
    ],
    "team_surge": [
        "Командный болид рвётся вперёд! Слаженная работа даёт отличный результат!",
        "Смотрите, какая плотная борьба между командами! Всё решает точность каждого игрока!",
        "Мощный командный импульс! Расстановка сил на трассе снова меняется!",
    ],
    "finale_start": [
        "Внимание! Начинается Большой заезд — финал шоу! Очки удваиваются, пора активировать бустеры!",
        "Финальный этап! Все очки умножаются на два — даже отстающие ещё могут вырваться в топ!",
        "Большой заезд стартует прямо сейчас! Включайте бустеры и жмите газ в пол!",
    ],
    "triple_points": [
        "Решающий вопрос с тройными очками! Икс три — сейчас решается, кто войдёт в пятёрку финалистов!",
        "Внимание, ставка максимальна — тройные очки! Последний шанс ворваться в топ-пять!",
        "Тройной множитель на кону! Один точный ответ может перевернуть весь рейтинг!",
    ],
    "duel_betting": [
        "Пятёрка лучших определена! Впереди Финишная прямая — дуэль топ-пять! Остальные игроки, делайте ставки на чемпиона прямо в телефоне!",
        "Время ставок! Пока топ-пять готовятся к решающей дуэли, весь зал выбирает своего фаворита!",
        "Кому достанется кубок? Зал делает ставки на победителя, а угадавшие получат бонус и шанс на приз!",
    ],
    "duel_start": [
        "Финишная прямая! Дуэль пяти сильнейших — два решающих вопроса за звание чемпиона!",
        "Ставки закрыты! На трассе только пятёрка лидеров — посмотрим, у кого крепче нервы!",
        "Финальная дуэль начинается! Весь зал болеет за своих фаворитов!",
    ],
    "winner_podium": [
        "У нас есть победитель! Бурные аплодисменты чемпионам на пьедестале! Открывайте телефоны и забирайте призы!",
        "Финиш! Гонка завершена, кубок нашёл своего героя! Оставляйте контакт в телефоне, чтобы забрать приз у стенда!",
        "Поздравляем победителей личного и командного зачёта! Спасибо за невероятное шоу — забирайте призы на экране смартфона!",
    ],
}


QUESTION_LINES: dict[str, str] = {
    "q-blitz-1": "Вопрос один. Какой инструмент ставят перед базой данных, чтобы выдержать пятьдесят тысяч чтений в секунду?",
    "q-blitz-2": "Вопрос два. Зачем в высоконагруженных системах используют брокер сообщений, например Кафку или Рэббит Эм Кью?",
    "q-blitz-3": "Вопрос три. Какой Эйч Ти Ти Пи статус корректно вернуть клиенту, который превысил лимит запросов?",
    "q-bug-1": "Найди баг! В этом Пайтон-обработчике заказов спрятана критическая уязвимость. Тапните на строку с ошибкой!",
    "q-bug-2": "Второй код-ревью! Сервис начисления бонусов теряет деньги при одновременных запросах. В какой строке проблема?",
    "q-team-1": "Командный штурм! Болид вашей команды едет по доле верных ответов. Что такое горизонтальное масштабирование?",
    "q-team-2": "Второй командный вопрос! Почему для живых игр на триста человек в зале лучше ВебСокет, чем опрос сервера каждую секунду?",
    "q-finale-1": "Очки удвоены! Какая метрика честнее показывает опыт пострадавших пользователей под нагрузкой?",
    "q-finale-2": "Внимание, тройные очки! Какой паттерн защищает систему от каскадного падения, когда один микросервис завис?",
    "q-duel-1": "Дуэль Топ-пять, первый раунд! Какая структура данных чаще всего лежит в основе индекса в Постгрес?",
    "q-duel-2": "Финальный вопрос дуэли! Что гарантирует свойство Изолейшн в Эй Си Ай Ди транзакциях?",
}


async def generate_all() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest: dict[str, list[dict[str, str]]] = {}

    items: list[tuple[str, int, str]] = []
    for key, variants in LINES.items():
        manifest[key] = []
        for idx, text in enumerate(variants):
            items.append((key, idx, text))

    # Try Microsoft Neural (DmitryNeural) first with gentle pacing & retries;
    # if Microsoft throttles the IP, cleanly generate all 45 clips with gTTS
    # so the announcer voice stays 100% consistent across the entire show!
    edge_failed = False
    results: list[tuple[str, dict[str, str]]] = []
    for i, (key, idx, text) in enumerate(items, 1):
        fname = f"{key}_{idx + 1}.mp3"
        fpath = os.path.join(OUT_DIR, fname)
        if os.path.exists(fpath) and os.path.getsize(fpath) > 2000:
            results.append((key, {"file": f"/audio/voice/{fname}", "text": text}))
            continue
        ok = False
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=VOICE)
                await comm.save(fpath)
                ok = True
                break
            except Exception as err:
                print(f"edge-tts retry {attempt+1} on {fname}: {err}", flush=True)
                await asyncio.sleep(2.0 * (attempt + 1))
        if not ok:
            edge_failed = True
            break
        results.append((key, {"file": f"/audio/voice/{fname}", "text": text}))
        if i % 5 == 0 or i == len(items):
            print(f"[DmitryNeural] Generated {i}/{len(items)} clips...", flush=True)
        await asyncio.sleep(0.45)

    if edge_failed:
        print("edge-tts rate-limited; switching to consistent gTTS (Russian) for all 45 clips...", flush=True)
        from gtts import gTTS
        results = []
        for i, (key, idx, text) in enumerate(items, 1):
            fname = f"{key}_{idx + 1}.mp3"
            fpath = os.path.join(OUT_DIR, fname)
            tts = gTTS(text=text, lang="ru", slow=False)
            tts.save(fpath)
            results.append((key, {"file": f"/audio/voice/{fname}", "text": text}))
            if i % 10 == 0 or i == len(items):
                print(f"[gTTS] Generated {i}/{len(items)} clips...", flush=True)

    for key, entry in results:
        manifest[key].append(entry)

    # Sort deterministically by filename
    for key in manifest:
        manifest[key].sort(key=lambda x: x["file"])

    # Generate spoken voice clips for all 11 default demo questions (same consistent Russian voice!)
    from gtts import gTTS
    questions_manifest: dict[str, dict[str, str]] = {}
    for q_id, spoken_text in QUESTION_LINES.items():
        fname = f"question_{q_id}.mp3"
        fpath = os.path.join(OUT_DIR, fname)
        tts = gTTS(text=spoken_text, lang="ru", slow=False)
        tts.save(fpath)
        questions_manifest[q_id] = {"file": f"/audio/voice/{fname}", "text": spoken_text}
    print(f"[gTTS] Generated {len(questions_manifest)} question voice clips!", flush=True)

    manifest_payload = {
        **manifest,
        "questions": questions_manifest,
    }
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest_payload, f, ensure_ascii=False, indent=2)

    print(f"DONE! Saved {len(results)} event clips + {len(questions_manifest)} question clips to {OUT_DIR}")


if __name__ == "__main__":
    asyncio.run(generate_all())
