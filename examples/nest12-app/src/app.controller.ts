/** Health endpoint used by the Express and Fastify smoke tests. */
import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /**
   * Fixed liveness payload. The old `defineXNestModuleOptions` helper was
   * removed with `src/core`, so no package option is needed here.
   */
  @Get('health')
  health(): { status: 'ok'; toolkit: true } {
    return { status: 'ok', toolkit: true };
  }
}
