import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { QueryService } from './query.service';
import { QueryRequestDto } from './dto/query-request.dto';
import { QueryResponseDto } from './dto/query-response.dto';
import { RateLimit } from '../auth/decorators/rate-limit.decorator';
import { AllowApiKey } from '../auth/decorators/allow-api-key.decorator';

// Sesión web o API key de una integración servidor-a-servidor (spec 13).
@Controller('query')
@AllowApiKey()
export class QueryController {
  constructor(private readonly queryService: QueryService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @RateLimit('query')
  async ask(@Body() dto: QueryRequestDto): Promise<QueryResponseDto> {
    return this.queryService.ask(dto.question, dto.topK);
  }
}
