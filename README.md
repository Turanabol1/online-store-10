# Практична робота № 10

**Тема:** Комунікація у реальному часі та система нотифікацій

**Виконав:** Дурицький М.М., група КН-43

**Варіант:** 6 — будівельні матеріали (`shipment_<batchId>`, `batchDispatched`)

**Обсяг:** рівні 1–2

## Мета роботи

- опанувати двосторонній зв'язок у реальному часі через WebSocket і Socket.IO у NestJS;
- створити WebSocket Gateway, обробити хуки `OnGatewayConnection` / `OnGatewayDisconnect` і налаштувати CORS;
- реалізувати широкомовлення (`broadcast`) та адресні кімнати (`Rooms`);
- створити клієнтський інтерфейс на HTML + JavaScript для перевірки взаємодії;
- реалізувати потік Server-Sent Events на базі RxJS `Observable`;
- перевірити одночасну роботу WebSocket-кімнат і SSE в одному застосунку.

## Середовище

- Windows 11, PowerShell
- Node.js v22.23.3, npm
- NestJS 12 (ESM)
- `@nestjs/websockets` 12.6.3, `@nestjs/platform-socket.io` 12.6.3, `socket.io` 4.8.4
- `socket.io-client` 4.8.4 (автоматичні тести)
- RxJS 7.8, TypeORM 1.1.3, PostgreSQL 16 у Docker
- Visual Studio Code, браузер Chromium (Playwright)

## Предметна область

Система каталогу будівельних матеріалів розширена диспетчерською відвантажень. Кожна партія має власну кімнату `shipment_<batchId>`, а підписники отримують подію `batchDispatched`, коли вантажівка виїжджає зі складу.

| Параметр | Значення |
|---|---|
| Кімната | `shipment_<batchId>` |
| Подія | `batchDispatched` |
| Тригер | `POST /notifications/dispatch` |
| SSE-потік | `GET /notifications/events/stream` |

## Структура проєкту

```text
src/
├── app.module.ts
├── main.ts                        # статичні файли public/ + ValidationPipe
├── notifications/
│   ├── dto/dispatch-batch.dto.ts
│   ├── events.gateway.ts          # Socket.IO Gateway
│   ├── notifications.controller.ts# SSE + REST-тригер
│   └── notifications.module.ts
├── auth/                          # JWT-автентифікація з ПР №9
├── materials/                     # каталог матеріалів
├── standards/
├── warehouses/
└── common/                        # фільтри, інтерсептори, middleware
public/
└── client.html                    # клієнт Socket.IO + SSE
```

## Рівень 1. Базовий

### 1.1. Встановлення залежностей і WebSocket Gateway

```bash
npm i @nestjs/websockets @nestjs/platform-socket.io socket.io
```

Шлюз створено з декоратором `@WebSocketGateway({ cors: { origin: '*' } })`. Він реалізує `OnGatewayInit`, `OnGatewayConnection` і `OnGatewayDisconnect`, веде облік активних сокетів і фіксує кожне підключення та відключення в логах.

```ts
@Public()
@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(EventsGateway.name);
  private readonly clients = new Set<string>();

  @WebSocketServer()
  server: Server;

  get activeConnections(): number {
    return this.clients.size;
  }

  afterInit(): void {
    this.logger.log('EventsGateway ініціалізовано (Socket.IO, CORS: *)');
  }

  handleConnection(client: Socket): void {
    this.clients.add(client.id);
    this.logger.log(`Клієнт підключився: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.clients.delete(client.id);
    this.logger.log(`Клієнт відключився: ${client.id}`);
  }
}
```

Декоратор `@Public()` потрібен тому, що глобальний `JwtAuthGuard` із ПР №9 застосовується і до WebSocket-обробників. Без нього кожне повідомлення перевірялося б як HTTP-запит і відхилялося б.

### 1.2. Ping/Pong і широкомовлення

Обробник `ping` відповідає лише тому сокету, який надіслав запит, а `broadcastNotification` транслює подію `globalAlert` усім активним клієнтам через `this.server.emit()`.

```ts
@SubscribeMessage('ping')
handlePing(@ConnectedSocket() client: Socket): void {
  client.emit('pong', {
    timestamp: new Date().toISOString(),
    message: 'pong',
  });
}

@SubscribeMessage('broadcastNotification')
handleBroadcast(
  @MessageBody() data: { message?: string },
  @ConnectedSocket() client: Socket,
): void {
  const message = data?.message?.trim() || 'Повідомлення без тексту';
  this.server.emit('globalAlert', {
    message,
    sender: client.id,
    timestamp: new Date().toISOString(),
  });
  this.logger.log(`Broadcast від ${client.id}: ${message}`);
}
```

### 1.3. Клієнтський інтерфейс

Файл `public/client.html` роздається Express через `app.useStaticAssets()` і доступний за адресою `http://localhost:3000/client.html`. Клієнтська бібліотека не потребує CDN: Socket.IO сам віддає її за шляхом `/socket.io/socket.io.js`.

```ts
app.useStaticAssets(join(process.cwd(), 'public'));
```

```html
<script src="/socket.io/socket.io.js"></script>
<script>
  const socket = io();

  socket.on('connect', () => {
    document.getElementById('statusText').textContent = 'Підключено';
    document.getElementById('socketId').textContent = `· ${socket.id}`;
  });

  socket.on('globalAlert', (data) => {
    addLog('globalLog', 'ALERT', data.message);
  });

  document.getElementById('broadcastBtn').addEventListener('click', () => {
    const message = document.getElementById('broadcastInput').value.trim();
    socket.emit('broadcastNotification', { message });
  });
</script>
```

Сторінка містить поле введення, кнопку надсилання, кнопку `Ping`, блок кімнат, журнал подій та секцію SSE. Дві вкладки з параметрами `?tab=A` і `?tab=B` демонструють широкомовлення: повідомлення, надіслане в першій вкладці, з'являється в обох.

![Консоль сервера: підключення, кімнати та відправка](screenshots/p10_01_server.jpg)

![Broadcast у вкладці A](screenshots/p10_02_broadcast_a.jpg)

![Broadcast отримано у вкладці B](screenshots/p10_03_broadcast_b.jpg)

## Рівень 2. Середній

### 2.1. Кімнати та адресні сповіщення

Клієнт приєднується до кімнати подією `joinRoom` і виходить через `leaveRoom`. Сервер нормалізує назву: якщо передано лише `batch-2026-06`, кімната автоматично стає `shipment_batch-2026-06`.

```ts
@SubscribeMessage('joinRoom')
handleJoinRoom(
  @MessageBody('roomId') roomId: string,
  @ConnectedSocket() client: Socket,
): void {
  const room = this.normalizeRoom(roomId);
  void client.join(room);
  client.emit('roomJoined', { roomId: room, timestamp: new Date().toISOString() });
}

@SubscribeMessage('leaveRoom')
handleLeaveRoom(
  @MessageBody('roomId') roomId: string,
  @ConnectedSocket() client: Socket,
): void {
  const room = this.normalizeRoom(roomId);
  void client.leave(room);
  client.emit('roomLeft', { roomId: room, timestamp: new Date().toISOString() });
}

emitToRoom(roomId: string, event: string, data: RoomEventPayload): number {
  const room = this.normalizeRoom(roomId);
  this.server.to(room).emit(event, data);
  return this.server.sockets.adapter.rooms.get(room)?.size ?? 0;
}
```

REST-тригер `POST /notifications/dispatch` імітує дію постачальника: формує подію `batchDispatched` і надсилає її виключно підписникам кімнати. У відповіді повертається кількість отримувачів.

```ts
@Post('dispatch')
@HttpCode(HttpStatus.OK)
dispatch(@Body() dto: DispatchBatchDto) {
  const batchId = dto.batchId.trim();
  const room = batchId.startsWith('shipment_') ? batchId : `shipment_${batchId}`;
  const payload = {
    batchId,
    status: dto.status?.trim() || 'DISPATCHED',
    message: `Партію ${batchId} відвантажено зі складу`,
    destination: dto.destination?.trim() || 'м. Київ, вул. Промислова, 12',
    truck: dto.truck?.trim() || 'AA 1234 BB',
    timestamp: new Date().toISOString(),
  };

  const recipients = this.eventsGateway.emitToRoom(room, 'batchDispatched', payload);
  return { success: true, event: 'batchDispatched', room, recipients, payload };
}
```

Перевірка ізоляції: вкладка A підписана на `shipment_batch-2026-06`, вкладка B — на `shipment_batch-other`. Після відвантаження подію отримує лише A (`recipients: 1`), а журнал B залишається без `batchDispatched`.

![Кімната shipment_batch-2026-06 отримала batchDispatched](screenshots/p10_04_room_a.jpg)

![Вкладка B у іншій кімнаті не отримала подію](screenshots/p10_05_room_b.jpg)

### 2.2. Server-Sent Events на RxJS

Контролер `NotificationsController` має ендпоінт `@Sse('events/stream')`, який повертає `Observable<MessageEvent>`. Потік створюється операторами `interval(5000)` і `map()`, а `startWith(-1)` дає негайне перше повідомлення та послідовні ідентифікатори `0, 1, 2…`.

```ts
@Public()
@Controller('notifications')
export class NotificationsController {
  private dispatchedBatches = 0;

  constructor(private readonly eventsGateway: EventsGateway) {}

  @Sse('events/stream')
  stream(): Observable<MessageEvent> {
    return interval(5000).pipe(
      startWith(-1),
      map((tick) => ({
        id: String(tick + 1),
        data: {
          serverTime: new Date().toISOString(),
          activeConnections: this.eventsGateway.activeConnections,
          dispatchedBatches: this.dispatchedBatches,
          uptimeSeconds: Math.round(process.uptime()),
        },
      })),
    );
  }
}
```

На клієнті використовується `EventSource`. Отримані значення оновлюють лічильники активних сокетів, кількості відвантажень та uptime, а також додаються в журнал.

```js
const stream = new EventSource('/notifications/events/stream');
stream.onmessage = (event) => {
  const message = JSON.parse(event.data);
  document.getElementById('connections').textContent = message.activeConnections;
  document.getElementById('dispatched').textContent = message.dispatchedBatches;
  addLog('sseLog', 'SSE', `id=${event.lastEventId} · ${message.serverTime}`);
};
```

Потік надходить кожні 5 секунд, містить монотонний `id`, поточний час сервера, кількість активних підключень і кількість відвантажених партій.

![SSE-потік системних подій](screenshots/p10_06_sse.jpg)

## Інструкція запуску

```bash
# 1. Підняти PostgreSQL 16 у Docker
docker compose up -d

# 2. Встановити залежності
npm install

# 3. Застосувати міграції
npm run migration:run

# 4. Запустити застосунок
npm run start:dev
```

Клієнт: `http://localhost:3000/client.html` (дві вкладки — `?tab=A` і `?tab=B`). Готові запити — у `requests.http`.

## Результати перевірки

| Крок | Дія | Результат |
|---|---|---|
| Ініціалізація шлюзу | запуск сервера | `EventsGateway ініціалізовано (Socket.IO, CORS: *)` |
| Підключення клієнтів | дві вкладки | у логах два різні `socket.id` |
| Ping/Pong | `socket.emit('ping')` | подія `pong` з ISO-таймстемпом |
| Broadcast | `broadcastNotification` | `globalAlert` отримали обидві вкладки |
| Вхід у кімнату | `joinRoom` | `shipment_batch-2026-06` і `shipment_batch-other` |
| Адресна подія | `POST /notifications/dispatch` | `200 OK`, `recipients: 1` |
| Ізоляція кімнат | вкладка B в іншій кімнаті | подію `batchDispatched` не отримала |
| SSE | `GET /notifications/events/stream` | `200`, `text/event-stream`, події кожні 5 с, `id` 0…4 |
| Лічильники SSE | активні вкладки | `activeConnections: 2`, `dispatchedBatches: 1` |
| Валідація | порожній `batchId` + зайве поле | `400 Bad Request` |
| Публічний каталог | `GET /materials` | `200 OK` (інтеграція з ПР №9 не порушена) |
| Помилки сервера | `server.err.log` | порожній |

## Контрольні питання

**1. Чим відрізняються HTTP і WebSocket?**

HTTP працює за схемою «запит — відповідь»: клієнт ініціює кожен обмін, сервер не може надіслати дані самостійно. WebSocket після handshake відкриває постійне двостороннє TCP-з'єднання, у якому і клієнт, і сервер можуть надсилати повідомлення в будь-який момент без накладних витрат на нові заголовки. Це критично для чатів, диспетчерських панелей і біржових котирувань.

**2. Які переваги дає Socket.IO над чистим WebSocket API?**

Socket.IO додає автоматичне перепідключення, heartbeat, fallback на HTTP long-polling, буферизацію повідомлень під час обриву, простори імен (namespaces), кімнати, acknowledgements та широкомовлення. Чистий WebSocket API у браузері цих механізмів не має, тому їх довелося б реалізовувати вручну.

**3. Що таке broadcasting і чим він відрізняється від відправки конкретному сокету?**

Broadcasting — надсилання події всім підключеним клієнтам (`io.emit()` або `socket.broadcast.emit()` для всіх, крім відправника). Відправка конкретному сокету використовує `socket.emit()` або `io.to(socketId).emit()` і стосується лише одного з'єднання. У роботі `globalAlert` є broadcast, а `pong` — відповіддю конкретному сокету.

**4. Як працюють Rooms і чому приєднання відбувається на сервері?**

Кімната — це логічна група сокетів у пам'яті сервера. `client.join(roomId)` додає сокет до множини кімнати, `client.leave(roomId)` — видаляє, а `io.to(roomId).emit()` надсилає подію лише членам групи. Приєднання виконується на сервері, бо клієнт не повинен мати можливості самостійно оголосити себе учасником захищеної групи: сервер перевіряє права, нормалізує ідентифікатор і лише тоді додає сокет.

**5. Що таке SSE і коли він доцільніший за WebSocket?**

Server-Sent Events — це односторонній потік `text/event-stream` від сервера до клієнта поверх звичайного HTTP. Він доцільний, коли клієнту потрібні лише оновлення від сервера: стрічки новин, прогрес задачі, метрики, статуси. SSE простіший за WebSocket, автоматично перепідключається, проходить через стандартні проксі та не потребує окремого протоколу. Для двостороннього обміну (чат, ігри) краще WebSocket.

**6. Який формат даних у `text/event-stream`?**

Потік складається з блоків, розділених двома переводами рядка. Поля: `data:` — корисне навантаження (може бути кілька рядків), `event:` — назва типу події (без нього спрацьовує `onmessage`), `id:` — ідентифікатор для `Last-Event-ID` після перепідключення, `retry:` — інтервал перепідключення в мілісекундах. Коментарі починаються з `:` і використовуються як heartbeat.

**7. Яку роль відіграють RxJS Observable у NestJS?**

`Observable` — це абстракція потоку подій, яку Nest використовує для SSE, WebSocket і черг. Оператори (`map`, `filter`, `interval`, `startWith`, `takeUntil`) дозволяють декларативно будувати конвеєр обробки, а підписка/відписка керує життєвим циклом. Для SSE Nest сам підписується на Observable і серіалізує кожне значення в подію; після закриття з'єднання підписка скасовується.

**8. Що таке SMTP-пастка і чому її використовують локально?**

SMTP-пастка (Mailpit, Mailtrap) — локальний SMTP-сервер, який приймає листи, але не відправляє їх реальним адресатам, а показує у веб-інтерфейсі. Це дозволяє тестувати шаблони, перевіряти HTML, вкладення та заголовки без ризику надіслати тестовий лист клієнту, без реальних облікових даних пошти й без спаму. Крім того, пастка не потребує інтернету та працює ізольовано в Docker.

**9. Які переваги комбінування WebSocket та Email?**

WebSocket дає миттєве оновлення в активній вкладці, але не працює, коли користувач офлайн або закрив сторінку. Email — довгостроковий канал, який зберігає повідомлення й доступний пізніше, але має затримку та не гарантує миттєвого прочитання. Разом вони покривають обидва сценарії: оперативне сповіщення диспетчера та документальне підтвердження (накладна) на пошту. (Реалізація Email належить до рівня 3.)

## Висновок

У роботі реалізовано повноцінний канал реального часу для диспетчерської відвантажень. Socket.IO Gateway фіксує підключення й відключення, відповідає на `ping`, транслює `globalAlert` усім клієнтам і підтримує адресні кімнати `shipment_<batchId>`. REST-тригер `POST /notifications/dispatch` надсилає подію `batchDispatched` лише підписникам конкретної партії, що підтверджено ізоляцією двох вкладок. Паралельно `@Sse('events/stream')` на RxJS транслює системні метрики кожні 5 секунд, а `client.html` демонструє обидва канали в одному інтерфейсі. Сервер відпрацював без помилок, SSE та WebSocket коректно співіснують у межах одного NestJS-застосунку.
