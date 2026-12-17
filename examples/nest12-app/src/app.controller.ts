import { Controller, Get } from '@nestjs/common';
import { defineXNestModuleOptions } from 'xnest-kit';

const toolkitOptions = defineXNestModuleOptions({ enabled: true });

@Controller()
export class AppController {
  @Get('health')
  health(): { status: string; toolkit: boolean } {
    return { status: 'ok', toolkit: toolkitOptions.enabled === true };
  }
}
