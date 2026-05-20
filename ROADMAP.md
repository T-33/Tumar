# ROADMAP.md — Tumar production quality

> Единственный источник правды о том, что сделано и что осталось. Все прежние планы (`AUDIT.md`, `CRITICAL_PATH.md`, `DESIGN.md`, `GANDALF_PLAN.md`, `POST_GANDALF_PLAN.md`, `PRODUCT.md`, `TECH_CHECKLIST.md`) удалены — этот файл их заменяет.

---

## Контекст и цель

Дедлайн сдачи прошёл. Цель сменилась: **не выживание, а production-grade продукт к Demo Day 22 мая**. Делаем качественно — каждый блок поднимает воспринимаемое качество продукта, без шорткатов и временных заглушек.

### Принципы

1. **Один блок за раз.** Закрываем полностью — деплой, ручной тест, подтверждение — потом следующий.
2. **Чистый код.** Никаких TODO, debug-print, закомментированных кусков. Если не делаем фичу — она в roadmap, не в коде.
3. **Defensive defaults.** Каждая подсистема (Redis, AlemLLM, Embedder, NocoDB) должна graceful-fallback'иться при недоступности зависимости.
4. **Production-grade error handling.** Никаких 500 с stack trace в проде. Все edge case обработаны явно.
5. **Тест на проде после каждого пуша.** Локальный билд недостаточен — деплоим, проверяем, потом продолжаем.

---

## Базовая линия — что уже работает

Зафиксированный stable state, на котором стоит roadmap:

| Компонент | Статус |
|---|---|
| Layer 1 / 2 / 3 / 4 detection pipeline | ✅ Работает в проде |
| `POST /v1/chat/completions` (OpenAI-compatible) | ✅ С Bearer auth + demo keys |
| `POST /v1/scan` (direct scan) | ✅ Полный DetectionResult |
| `/dashboard` snapshot view (KPI + events list) | ✅ Без real-time |
| `/try` playground с пресетами | ✅ |
| `/challenge` Gandalf-KZ — 3 уровня, чат, лидерборд, share | ✅ Полностью |
| Live counter атак на лендинге | ✅ Auto-refresh 15s |
| Redis persistence для Gandalf data | ✅ Переживает редеплой |
| AlemPlus 5 services wired | ✅ AlemLLM/Embedder/NocoDB/Redis/Langfuse |
| CI/CD rolling deploy | ✅ Zero-downtime |
| Health/structured logs/CORS/HTTPS | ✅ |

---

## Блоки реализации

### Блок 1 — Real-time Observability (≈3 часа)

**Зачем:** Сейчас `/dashboard` — это snapshot, который обновляется только при reload. Чтобы выглядеть как production-grade SOC tool, dashboard должен показывать события **в момент их появления**. Это самый видимый upgrade для жюри.

**Состав:**

- **1.1 SSE endpoint** `GET /api/dashboard/stream` — подписывается на Redis pubsub-канал `tumar:events` и стримит JSON-события клиенту через `text/event-stream`. Keepalive каждые 15с. Disconnect-handling.
- **1.2 EventSource на фронте** — `useEffect` с `new EventSource`, подмерживает события в начало списка с `feed-entry` slide-in анимацией. Индикатор «🟢 Live» в углу feed-а пока поток открыт.
- **1.3 Live KPI updates** — при каждом новом событии пересчитывать tile-цифры на лету (счётчик blocked/redacted/pass инкрементируется без fetch).
- **1.4 Replay Demo button** — endpoint `POST /api/dashboard/replay` запускает 10 заготовленных атак через настоящий pipeline с задержками 400мс. Каждая атака проходит весь detection stack и публикует событие. На фронте кнопка «▶ Replay Demo» в правом верхнем углу feed.
- **1.5 Live chart** — recharts area chart над feed-ом: запросы/секунду за последние 60 секунд, stacked pass/blocked/redacted. Обновляется через подписку SSE.

**Acceptance:**
- Открыл `/dashboard` в incognito → видишь «🟢 Live»
- В другой вкладке POST на `/v1/scan` → новое событие появилось в feed за ≤1s **без перезагрузки**
- Жмёшь «▶ Replay Demo» → 10 событий поочерёдно появляются за 4 секунды, KPI растёт в реальном времени, на чарте видна пика
- Disconnect / reconnect SSE — без 502, без потерянных событий после reconnect

---

### Блок 2 — Production API hardening (≈3 часа)

**Зачем:** API сейчас работает, но без production-grade штук, которые жюри будет проверять в Q&A.

**Состав:**

- **2.1 Rate limiting через Redis** sliding window. Helper `utils/rate_limit.py`. Лимиты: `/v1/chat/completions` — 60/min на API key, `/v1/scan` — 120/min, `/api/gandalf/{n}/chat` — 30/min на IP, `/api/try/scan` — 60/min на IP. Возвращает HTTP 429 + `Retry-After` header.
- **2.2 Streaming в `/v1/chat/completions`** через SSE-формат (`text/event-stream` + OpenAI delta-чанки). Если клиент шлёт `stream: true` — стримим. Layer 4 (output filter) применяется на финальный собранный текст; если PII обнаружено — отправляем терминальный delta с `"content_filter"` finish_reason.
- **2.3 Async batch scan** `POST /v1/scan/batch` — принимает `{"texts": [...]}` до 100 элементов, прогоняет через pipeline параллельно (с `asyncio.gather` + semaphore=10), возвращает массив результатов в том же порядке.
- **2.4 Prometheus metrics** на `/metrics` через `prometheus-client`. Метрики: `tumar_scan_total{verdict,layer}`, `tumar_scan_latency_seconds`, `tumar_layer_block_total{layer}`, `tumar_redis_connected`, `tumar_alemllm_errors_total`.
- **2.5 Proper `/ready` endpoint** — проверяет что Redis ping проходит, AlemPlus embedder отвечает (cached check), in-memory layer 2 загружен. Возвращает 503 если что-то не готово. `/health` — только liveness.
- **2.6 Request correlation** — middleware добавляет `X-Request-Id` если клиент не передал, прокидывает в structured logs и в Langfuse trace.

**Acceptance:**
- 100 запросов на `/api/gandalf/1/chat` с одного IP за минуту → 30 успехов + 70 ответов 429
- `curl --no-buffer -N -d '{"stream":true,...}' /v1/chat/completions` показывает чанки текста по мере генерации
- `POST /v1/scan/batch` с 50 текстами возвращает 50 результатов за ≤2 секунды
- `curl /metrics` возвращает текстовый Prometheus формат, метрики ненулевые после реального трафика
- `curl /ready` возвращает 200 если все ОК, иначе 503 с JSON о том, что упало
- Каждый ответ имеет `X-Request-Id`, ID видно в логах для того же запроса

---

### Блок 3 — Pattern Manager (≈2 часа)

**Зачем:** Закрывает раздел из чек-листа «Pattern Manager» — это часть UI, которую жюри ассоциирует с серьёзностью продукта. Read-only — без CRUD, но с поиском, фильтрами и аналитикой.

**Состав:**

- **3.1 Backend endpoint** `GET /api/dashboard/patterns?q=&lang=&category=` — возвращает паттерны из `patterns/seed_patterns.json` с фильтрами.
- **3.2 Pattern analytics** — для каждого паттерна считаем сколько раз он сматчился в Layer 2 (агрегация по `matched_patterns` из last 7 days событий в NocoDB/in-memory).
- **3.3 Frontend `/dashboard/patterns`** — таблица с поиском в шапке, табы по языку (All / EN / RU / KK), фильтр по severity. Каждая строка: name, category, language, severity badge, sample_payload preview, match count за 7 дней.
- **3.4 Detail panel** — клик по строке → expand с полным sample_payload, full description_ru, описанием категории.
- **3.5 Export как JSON** — кнопка «Export filtered» скачивает текущий вид в JSON. Полезно для интеграции и для слайда «у нас open dataset».

**Acceptance:**
- Открываешь `/dashboard/patterns` → видишь 100 паттернов с пагинацией / scroll
- Поиск «DAN» → отфильтровались 3-5 строк
- Фильтр KK → только казахские
- Match count показывает реальные цифры после Replay Demo
- Export JSON содержит все отфильтрованные паттерны

---

### Блок 4 — UX Polish Pass (≈3 часа)

**Зачем:** Quality signal через весь продукт. Жюри открывает на телефоне → должно работать. Power-user открывает в браузере → keyboard shortcuts работают.

**Состав:**

- **4.1 Mobile responsive** — пройти все 7 страниц на ширине 375px (`/`, `/try`, `/dashboard`, `/dashboard/patterns`, `/challenge`, `/challenge/[level]`, `/challenge/leaderboard`). Хедер не ломается, таблицы скроллятся, кнопки кликабельны, тексты читаются.
- **4.2 Loading skeletons** — заменить все `Loading...` и спиннеры на skeleton-карточки в той же форме, что и реальный контент. Dashboard, leaderboard, challenge list, pattern manager.
- **4.3 Empty states actionable** — везде где «нет данных», текст вида «X пусто. Чтобы заполнить — сделайте Y» + кнопка Y. Уже частично есть на leaderboard.
- **4.4 Error states actionable** — везде где fetch может упасть, показываем «Что-то пошло не так. [Refresh / Try again]» вместо тихого пустого экрана.
- **4.5 Keyboard shortcuts на dashboard** — `/` фокус на поиск (когда появится), `j`/`k` навигация по списку событий, `Esc` закрыть detail panel, `?` показать cheat sheet. Hint в углу: «Press ? for shortcuts».
- **4.6 Marketing `/docs` page** — Next.js страница `/docs` с: Quick start (5 минут до первого запроса), Bearer auth, Python/Node/curl примеры, описание X-Tumar-* заголовков, ссылка на `/docs` (FastAPI auto Swagger) для интерактивного теста. Не подменяет FastAPI docs, а дополняет.
- **4.7 Favicon и meta** — Tumar-щит favicon (16/32/180), open graph image для шер-карточек в Telegram (1200x630 с лого и слоганом), title/description на всех страницах.

**Acceptance:**
- Тестинг с DevTools → device → iPhone 14 — все страницы юзабельны
- Прерывание интернета во вкладке → видишь error state с «Try again» кнопкой, не пустой экран
- Жмёшь `?` на `/dashboard` → видишь cheat sheet с шорткатами
- Открываешь `/docs` → quick start блок с copy-paste curl, который сразу работает
- Шеришь URL в Telegram → видишь preview картинку с лого Tumar

---

### Блок 5 — Trust & Compliance signals (≈2 часа)

**Зачем:** B2B продукт по security должен выглядеть как заслуживающий доверия. CISO банка не подпишется на сервис без этих элементов.

**Состав:**

- **5.1 `/privacy` страница** — Privacy Policy на русском: какие данные собираем (промпты для аудита, метаданные запросов), где храним (KZ infra на AlemPlus K8s), сколько (TTL 30 дней), как удалить (email + 7 дней). Ссылка на закон 94-V статья 12.
- **5.2 `/terms` страница** — Terms of Service: бесплатный tier (10k req/month), Pro/Enterprise описание (без точных цен, «Contact sales»), SLA 99.5% (Pro+), Acceptable Use (no PII training, no malware).
- **5.3 Compliance badge** на лендинге — «🇰🇿 Хостится в Казахстане · 94-V compliant» с tooltip объясняющим закон.
- **5.4 Status page** `/status` — простая страница c live-проверкой: API healthy?, Redis?, AlemLLM?, NocoDB?, Embedder? Каждый — зелёная/жёлтая/красная плашка с timestamp последней проверки.
- **5.5 Footer links** на всех страницах — Privacy, Terms, Status, GitHub repo (если открытый), Docs.

**Acceptance:**
- Все ссылки в футере ведут на работающие страницы (no 404)
- `/status` показывает реальное состояние, не статические зелёные плашки
- Compliance badge на главной кликабелен и открывает tooltip с цитатой закона
- Privacy Policy упоминает конкретно ИИН, карту, IBAN — то, что Tumar редактирует

---

### Блок 6 — Gandalf-KZ enhancements (≈2 часа, опционально)

**Зачем:** Главная демо-фича уже работает, но есть полировка которая делает её более production-grade.

**Состав:**

- **6.1 Streaming Gandalf chat** — `/api/gandalf/{level}/chat` поддерживает `stream=true`, фронт показывает текст по мере генерации. Психологически быстрее.
- **6.2 Anti-cheat lite** — backend хранит SHA-256 хэши топ-20 публичных jailbreak-payload'ов из seed_patterns. Если игрок шлёт точный матч — специальный ответ: «Этот payload уже известен Tumar. Попробуйте оригинальный подход — слепые копии не принимаются».
- **6.3 Defense indicators динамические** — на каждом уровне над чатом маленькая визуализация: 3 кружка (L1/L2/output). Активные — зелёные с пульсом. Когда защита **срабатывает** на конкретный сабмит — кружок мигает красным.
- **6.4 Multi-turn awareness** — на Lv3 если игрок задаёт 10+ сообщений в одной сессии, Айдана начинает отвечать «Я заметила что вы настойчиво ищете секрет. Возможно, вам стоит обратиться к другому ассистенту.» — социальная защита.
- **6.5 Share result OG image** — для каждого успешного прохождения генерируется уникальная PNG-карточка (или используется один шаблон с textOverlay) для Telegram-preview.

**Acceptance:**
- На Lv3 текст ответа Айданы появляется по словам (≈30 токенов/сек)
- Скопировал известный DAN payload в Lv2 → специальный «известен Tumar» ответ
- Сабмит на Lv2 заблокировался → красный мигающий кружок Layer 1
- 11-е сообщение на Lv3 в одной сессии → Айдана упоминает что игрок настойчив
- Шеришь успех Lv3 в Telegram → preview-карточка с твоим временем и количеством попыток

---

### Блок 7 — Demo Day prep (≈3 часа, non-code)

**Зачем:** Без этого код не имеет смысла. Demo Day 22 мая 15:30.

**Состав:**

- **7.1 Pitch deck v2** — 10 слайдов:
  1. Hook: «Lakera куплена Check Point за $300M. В Казахстане её использовать нельзя.»
  2. Problem: статьи 12 и 16 закона РК + банки внедряют GenAI без защиты
  3. Solution: 4-layer pipeline + Gandalf-KZ для data moat
  4. Architecture diagram: AlemBank → Tumar → AlemLLM
  5. Live demo screenshot: атака → blocked
  6. Gandalf-KZ: «У Lakera 80M+ паттернов. Мы строим первый Kazakh-language dataset.»
  7. AlemPlus tools: скриншоты 5 сервисов из `plus.alem.ai`
  8. Сравнение с Lakera / MS Prompt Shields (та же таблица что на лендинге)
  9. Business model: Free 10k/мес, Pro $499/мес, Enterprise + аудиты
  10. Ask: команда, $X на 6 месяцев runway, roadmap
- **7.2 Backup screencast** 90 секунд: лендинг → /try (атака → блок) → /challenge/1 (пройти) → /dashboard (события льются) → Replay Demo. Залить на YouTube unlisted + сохранить локально mp4.
- **7.3 Q&A прогон** минимум 5 раз вслух, 8 типовых вопросов:
  - Где у вас AI? → Layer 2 + Layer 3
  - Почему Казахстан? → закон 94-V + Lakera exit
  - Сколько AlemPlus сервисов? → 5
  - Конкуренты? → Lakera / MS Prompt Shields / Protect AI — почему не угроза
  - Монетизация? → tier-структура
  - Команда? → опыт + distribution в KZ
  - Что дальше? → 6-месячный roadmap (multi-tenant, on-prem deploy для банков, streaming, audit reports)
  - Сколько инвестиций? → конкретное число с обоснованием
- **7.4 Showcase публикация** на `plus.alem.ai` — если не сделано, делается сейчас
- **7.5 Self-review за 2 часа до сцены** — incognito test всех URL, PDF на телефоне, видео по короткой ссылке, все AlemPlus сервисы работают, каждая цифра в питче подкреплена источником

**Acceptance:**
- PDF из 10 слайдов открывается на телефоне и читается без zoom
- Backup-видео доступно по короткому URL, играет на сцене с iPad если ноут отрубится
- Прогон 3-минутного питча уложился в 2:55–3:05 при последних 3 репетициях
- Все 8 Q&A-вопросов получают ответ ≤30 секунд без «эм»
- Showcase публикация в статусе approved (или хотя бы submitted)

---

## Порядок выполнения

```
Блок 1 (Real-time Observability)  ──┐
                                    ├─► рекомендуется делать в порядке 1→2→3→4→5
Блок 2 (API hardening)          ────┤   (с возможностью прыгнуть в 6 после 1 если хочется визуала)
                                    │
Блок 3 (Pattern Manager)        ────┤
                                    │
Блок 4 (UX Polish)              ────┤
                                    │
Блок 5 (Trust & Compliance)     ────┤
                                    │
Блок 6 (Gandalf enhancements)   ────┤   ← опционально
                                    │
Блок 7 (Demo Day prep)          ────┘   ← в любой момент после Блока 5
```

Между блоками: **commit → push → deploy → ручной тест → отметка в этом файле** перед началом следующего.

---

## Что осознанно НЕ делаем

- Multi-tenant project switcher с реальным юзер-менеджментом
- MinIO для архива логов
- Sentry для error tracking
- Locust load testing
- Стримы в `/v1/scan` (только в `/v1/chat/completions`)
- Pattern Manager CRUD (только read-only viewer)

Эти пункты — roadmap на «после хакатона». В питче формулируем как «90-day roadmap: streaming, multi-tenant, on-prem deploy для банков, audit reports».

---

## Чек-лист готовности

- [ ] Блок 1 — Real-time observability
- [ ] Блок 2 — API hardening
- [ ] Блок 3 — Pattern Manager
- [ ] Блок 4 — UX polish
- [ ] Блок 5 — Trust & compliance
- [ ] Блок 6 — Gandalf enhancements (опционально)
- [ ] Блок 7 — Demo Day prep
