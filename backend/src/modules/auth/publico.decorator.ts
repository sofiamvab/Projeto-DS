import { SetMetadata } from '@nestjs/common';

export const ROTA_PUBLICA = 'rotaPublica';

// Libera a rota sem login. Use só onde o ESCOPO permite (hoje: healthcheck).
export const Publico = () => SetMetadata(ROTA_PUBLICA, true);
