import { DynamicModule, Module } from '@nestjs/common';

import { SOCKET_IO_CONFIG } from './socketio.constants.ts';
import { INestApplicationExtended, SocketIOModuleProps } from './socketio.model.ts';
import { SocketIOService } from './socketio.service.ts';

@Module({})
export class SocketIOModule {
  /**
   * Attaches Socket.IO directly to the NestJS application's HTTP server.
   * Auto-detects Fastify or Express and preserves Fastify shutdown hooks.
   * @see https://socket.io/docs/v4/server-initialization/
   * @param app - NestJS application instance
   * @param customAdapter - Optional adapter for an otherwise unsupported HTTP adapter
   */
  static async attach(app: INestApplicationExtended, customAdapter?: unknown): Promise<void> {
    const service = app.get(SocketIOService);
    const adapter = app.getHttpAdapter();
    const instance = adapter.getInstance();

    const isFastify = instance && typeof instance.register === 'function';
    const isExpress = instance && typeof instance.listen === 'function';

    if (isFastify || isExpress) {
      const { Server } = await import('socket.io');
      service.io = new Server(app.getHttpServer(), service.config.opts);

      if (isFastify) {
        instance.addHook('preClose', (done: () => void) => {
          service.io.local.disconnectSockets(true);
          done();
        });
        instance.addHook('onClose', (_fastify: unknown, done: () => void) => {
          service.close(done);
        });
      }
      return;
    }

    if (customAdapter) {
      await app.register(customAdapter, service.config.opts);
      service.io = adapter.getInstance().io;
      return;
    }

    throw new Error(
      'Could not detect Fastify or Express adapter. Please open an issue at https://github.com/ehildt/tripleF',
    );
  }

  /**
   * Creates a dynamic SocketIOModule with async configuration.
   * @see https://github.com/ehildt/tripleF/wiki/socket-io.module
   * @param options - Module configuration options
   */
  static registerAsync(options: SocketIOModuleProps): DynamicModule {
    return {
      module: SocketIOModule,
      global: options.global,
      exports: [SocketIOService],
      providers: [
        SocketIOService,
        {
          inject: options.inject,
          provide: SOCKET_IO_CONFIG,
          useFactory: options.useFactory,
        },
      ],
    };
  }
}
