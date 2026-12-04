import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class CancelHarnessJobDto {
  @ApiProperty({
    description: 'The request ID of the job to cancel',
    example: 'ax25',
  })
  @IsString()
  requestId!: string;
}
