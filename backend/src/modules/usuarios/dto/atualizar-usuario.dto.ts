import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

// Nome, e-mail e username vêm do Keycloak/LDAP; aqui só se ativa ou desativa.
export class AtualizarUsuarioDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  ativo!: boolean;
}
