import { Injectable, OnModuleInit } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';

import { HARNESS_EVENT_TYPES } from '../../harness/constants/harness-event-types.constant.js';
import { HarnessQueueService } from '../../harness/services/queue/harness-queue.service.js';
import { buildSocketEvent } from '../helpers/build-socket-event.helper.js';

@Injectable()
export class SocketIOEventsService implements OnModuleInit {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly socketIOService: SocketIOService,
    private readonly harnessQueueService: HarnessQueueService,
  ) {}

  onModuleInit(): void {
    this.setupConnectionHandlers();
  }

  private setupConnectionHandlers(): void {
    const socketIO = this.socketIOService.io;
    if (!socketIO) {
      this.logger.warn(SocketIOEventsService.name, {
        msg: 'Socket.IO instance not available',
      });
      return;
    }

    socketIO.on('connection', (socket) => {
      this.logger.debug(SocketIOEventsService.name, {
        msg: 'Socket client connected',
        socketId: socket.id,
      });

      socket.on('join', async (roomId: string) => {
        try {
          await socket.join(roomId);
          this.logger.debug(SocketIOEventsService.name, {
            msg: 'Socket joined room',
            socketId: socket.id,
            roomId,
            clients: socketIO.sockets.adapter.rooms.get(roomId)?.size ?? 0,
          });
        } catch (err) {
          this.logger.error(SocketIOEventsService.name, {
            msg: 'Socket join failed',
            err: err instanceof Error ? err : new Error(String(err)),
            socketId: socket.id,
            roomId,
          });
        }
      });

      socket.on('leave', async (roomId: string) => {
        try {
          await socket.leave(roomId);
          this.logger.debug(SocketIOEventsService.name, {
            msg: 'Socket left room',
            socketId: socket.id,
            roomId,
          });
        } catch (err) {
          this.logger.error(SocketIOEventsService.name, {
            msg: 'Socket leave failed',
            err: err instanceof Error ? err : new Error(String(err)),
            socketId: socket.id,
            roomId,
          });
        }
      });

      socket.on('cancel', async (requestId: string) => {
        this.logger.info(SocketIOEventsService.name, {
          msg: 'Socket requested cancellation',
          socketId: socket.id,
          requestId,
        });
        try {
          const result = await this.harnessQueueService.cancel(requestId);
          // The ack goes back on the original 'cancel_result' channel, now
          // carrying a v1 reply envelope whose type is 'harness:cancelled'.
          socket.emit(
            'cancel_result',
            buildSocketEvent(
              HARNESS_EVENT_TYPES.cancelled,
              { success: result },
              { kind: 'reply', meta: { requestId } },
            ),
          );
        } catch (err) {
          this.logger.error(SocketIOEventsService.name, {
            msg: 'Socket cancellation failed',
            err: err instanceof Error ? err : new Error(String(err)),
            socketId: socket.id,
            requestId,
          });
        }
      });

      socket.on('disconnect', (reason) => {
        this.logger.debug(SocketIOEventsService.name, {
          msg: 'Socket client disconnected',
          socketId: socket.id,
          reason,
        });
      });
    });
  }
}
