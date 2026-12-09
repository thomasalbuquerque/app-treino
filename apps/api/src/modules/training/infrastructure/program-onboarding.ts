import { Injectable } from '@nestjs/common';
import type { UserOnboarding } from '../../identity/application/ports.js';
import { ProgramProvisioner } from '../application/program-provisioner.js';

/** Identity → Training integration: create the UserProgram when a user registers. */
@Injectable()
export class ProgramOnboarding implements UserOnboarding {
  constructor(private readonly provisioner: ProgramProvisioner) {}

  async onUserCreated(userId: string) {
    await this.provisioner.ensure(userId);
  }
}
