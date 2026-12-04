import { Body, Controller, Get, HttpCode, HttpStatus, Post, Sse } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { interval, map, startWith } from 'rxjs';
import type { Observable } from 'rxjs';
import { Public } from '../auth/decorators/public.decorator.js';
import { DispatchBatchDto } from './dto/dispatch-batch.dto.js';
import { EventsGateway } from './events.gateway.js';

@Public()
@Controller('notifications')
export class NotificationsController {
  private dispatchedBatches = 0;

  constructor(private readonly eventsGateway: EventsGateway) {}

  // Односторонній потік: сервер надсилає подію кожні 5 секунд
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

  // Демонстраційний тригер: REST -> WebSocket-подія в кімнату shipment_<batchId>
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
    this.dispatchedBatches += 1;

    return {
      success: true,
      event: 'batchDispatched',
      room,
      recipients,
      message:
        recipients > 0
          ? 'Подію batchDispatched надіслано підписникам кімнати'
          : 'Подію сформовано, але в кімнаті немає активних підписників',
      payload,
    };
  }
}
