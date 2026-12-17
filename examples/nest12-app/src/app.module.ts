import { Module } from '@nestjs/common';
import { createPresetEnvSchema, XNestConfigModule } from 'xnest-kit';
import { AppController } from './app.controller.js';

const envSchema = createPresetEnvSchema();

@Module({
  imports: [
    XNestConfigModule.forRoot({
      schema: envSchema,
      source: process.env,
      isGlobal: true,
    }),
  ],
  controllers: [AppController],
})
export class AppModule {}
