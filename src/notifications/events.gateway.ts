import { Logger } from '@nestjs/common';
import type {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { Public } from '../auth/decorators/public.decorator.js';

export interface RoomEventPayload {
  batchId?: string;
  status: string;
  message: string;
  destination?: string;
  truck?: string;
  timestamp: string;
}

// @Public() вимикає глобальний JwtAuthGuard для WebSocket-обробників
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

  // Відповідь лише тому сокету, який надіслав ping
  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket): void {
    client.emit('pong', {
      timestamp: new Date().toISOString(),
      message: 'pong',
    });
  }

  // Широкомовлення: подію отримують усі активні сокети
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

  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ): void {
    const room = this.normalizeRoom(roomId);
    void client.join(room);
    this.logger.log(`Клієнт ${client.id} приєднався до кімнати: ${room}`);
    client.emit('roomJoined', { roomId: room, timestamp: new Date().toISOString() });
  }

  @SubscribeMessage('leaveRoom')
  handleLeaveRoom(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ): void {
    const room = this.normalizeRoom(roomId);
    void client.leave(room);
    this.logger.log(`Клієнт ${client.id} вийшов з кімнати: ${room}`);
    client.emit('roomLeft', { roomId: room, timestamp: new Date().toISOString() });
  }

  // Адресна відправка виключно підписникам конкретної кімнати
  emitToRoom(roomId: string, event: string, data: RoomEventPayload): number {
    const room = this.normalizeRoom(roomId);
    this.server.to(room).emit(event, data);
    this.logger.log(
      `Сповіщення надіслано в кімнату ${room}: ${event} (${data.status})`,
    );
    return this.server.sockets.adapter.rooms.get(room)?.size ?? 0;
  }

  private normalizeRoom(roomId: string): string {
    const value = roomId?.trim();
    if (!value) {
      return 'shipment_unknown';
    }
    return value.startsWith('shipment_') ? value : `shipment_${value}`;
  }
}
