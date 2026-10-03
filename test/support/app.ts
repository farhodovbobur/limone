import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ZodValidationPipe } from 'nestjs-zod';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/shared/guards/roles.guard';

export interface Actor {
  sub: number;
  role: string;
}

export interface TestApp {
  app: INestApplication<App>;
  http: App;
}

export function actor(role = 'superadmin'): Actor {
  return { sub: 0, role };
}

export async function startApp(
  signedInAs: Actor,
  options: { realRoles?: boolean } = {},
): Promise<TestApp> {
  const signedIn = {
    canActivate: (ctx: ExecutionContext) => {
      const req = ctx.switchToHttp().getRequest<{ user?: unknown }>();
      req.user = { sub: signedInAs.sub, role: signedInAs.role };
      return true;
    },
  };

  let building = Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(JwtAuthGuard)
    .useValue(signedIn);

  if (!options.realRoles) {
    building = building
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true });
  }

  const app: INestApplication<App> = (
    await building.compile()
  ).createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ZodValidationPipe());
  await app.init();
  await app.listen(0);

  return { app, http: app.getHttpServer() };
}

export async function seedBotUser(
  app: INestApplication<App>,
  username: string,
  firstName: string,
): Promise<number> {
  const rows: { id: number }[] = await app.get(DataSource).query(
    `INSERT INTO users (username, first_name, password_hash, role_id, is_active)
       VALUES ($1, $2, 'not-a-login',
               (SELECT id FROM roles WHERE name = 'superadmin'), false)
       ON CONFLICT (username) DO UPDATE SET first_name = EXCLUDED.first_name
       RETURNING id`,
    [username, firstName],
  );
  return rows[0].id;
}
