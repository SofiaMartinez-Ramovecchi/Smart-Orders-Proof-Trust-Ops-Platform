import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@/auth/current-user.decorator';
import type { User } from '@/accounts/domain';
import { AccountsService } from '@/accounts/accounts.service';
import { TeamService } from '@/accounts/team.service';

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly team: TeamService,
  ) {}

  @Get('me')
  me(@CurrentUser() user: User) {
    return this.accounts.identity(user);
  }

  @Patch('me')
  update(@CurrentUser() user: User, @Body() body: Record<string, unknown>) {
    return this.accounts.updateProfile(user, body ?? {});
  }

  @Post('me/password')
  @HttpCode(200)
  changePassword(@CurrentUser() user: User, @Body() body: Record<string, unknown>) {
    return this.accounts.changePassword(user, body ?? {});
  }

  @Get('directory')
  directory(@CurrentUser() user: User) {
    return this.team.directory(user);
  }
}

@Controller('org/members')
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.team.list(user);
  }

  @Post()
  @HttpCode(201)
  invite(@CurrentUser() user: User, @Body() body: Record<string, unknown>) {
    return this.team.invite(user, body ?? {});
  }

  @Patch(':id')
  update(@CurrentUser() user: User, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.team.updateRoles(user, id, body ?? {});
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.team.disable(user, id);
  }
}
