import { ApiProperty } from '@nestjs/swagger';
import { IsArray } from 'class-validator';

export class UpsertPlaylistDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    example: [{ videoUrl: 'https://youtu.be/abc', title: 'Some video' }],
  })
  @IsArray()
  videos!: Array<Record<string, unknown>>;
}
