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
import { ClientesService, type Paginated } from './clientes.service';
import {
  CreateClienteDto,
  ListClientesQueryDto,
  UpdateClienteDto,
} from './dto/cliente.dto';
import { Cliente } from './entities/cliente.entity';

@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  search(@Query() query: SearchQueryDto): Promise<Cliente[]> {
    return this.clientesService.search(query.search);
  }

  // Declarado antes de ':id' para que "listado" no se tome como un id.
  @Get('listado')
  list(@Query() query: ListClientesQueryDto): Promise<Paginated<Cliente>> {
    return this.clientesService.list(query);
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
