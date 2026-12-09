import { HttpModule } from '@nestjs/axios';
import { DynamicModule, Module } from '@nestjs/common';

import { MediaUrlValidatorService } from './media-url-validator.service.js';

/** Owns outbound URL validation independently from response and sanitization policy. */
@Module({})
export class MediaValidationModule {
  private static readonly registration: DynamicModule = {
    module: MediaValidationModule,
    exports: [MediaUrlValidatorService],
    imports: [HttpModule],
    providers: [MediaUrlValidatorService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return MediaValidationModule.registration;
  }
}
