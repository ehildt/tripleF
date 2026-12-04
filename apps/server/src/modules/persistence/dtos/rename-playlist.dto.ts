import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RenamePlaylistDto {
  @ApiProperty({ example: 'Focus' })
  @IsString()
  @IsNotEmpty()
  newName!: string;
}
