import { ApiProperty } from '@nestjs/swagger';

import { SocketInfo } from './socket-info.dto.js';

export class HarnessControllerResponse {
  @ApiProperty({ type: SocketInfo })
  realtime!: SocketInfo;
}
