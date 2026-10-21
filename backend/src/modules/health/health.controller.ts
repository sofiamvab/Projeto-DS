import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller('health')
export class HealthController {
  // Única rota sem login (ESCOPO, seção 11): usada para saber se a API está no ar.
  @Get()
  @ApiOkResponse({ description: 'API no ar' })
  verificar() {
    return { status: 'ok' };
  }
}
