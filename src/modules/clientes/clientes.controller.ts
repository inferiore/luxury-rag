import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { SearchQueryDto } from '../../common/dto/search-query.dto';
import { RequireScope } from '../auth/decorators/require-scope.decorator';
import { ClientesService } from './clientes.service';
import { CreateClienteDto, UpdateClienteDto } from './dto/cliente.dto';
import { Cliente } from './entities/cliente.entity';

@Controller('clientes')
@RequireScope('quotes')
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  search(@Query() query: SearchQueryDto): Promise<Cliente[]> {
    return this.clientesService.search(query.search);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Cliente> {
    return this.clientesService.findById(id);
  }

  @Post()
  create(@Body() dto: CreateClienteDto): Promise<Cliente> {
    return this.clientesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClienteDto,
  ): Promise<Cliente> {
    return this.clientesService.update(id, dto);
  }
}
