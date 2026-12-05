import { Container, InjectionToken } from "@needle-di/core";
import { ApiService } from "../modules/api/api.service.ts";
import { WidgetService } from "../modules/api/widget/widget.service.ts";
import { AuthService } from "../modules/auth/auth.service.ts";
import { ChatService } from "../modules/chats/chat.service.ts";
import { AutotestService } from "../modules/projects/autotests/autotests.service.ts";
import { DeploymentService } from "../modules/projects/deployment.service.ts";
import { ProjectService } from "../modules/projects/project.service.ts";
import { SearchService } from "../modules/search/search.service.ts";
import { SourceService } from "../modules/sources/source.service.ts";
import { AiService } from "./ai.ts";
import { db, pool, type Database, type SqlClient } from "./db.ts";

const DATABASE = new InjectionToken<Database>("Prisma database");
const SQL = new InjectionToken<SqlClient>("PostgreSQL query client");

export const container = new Container().bindAll(
  { provide: DATABASE, useValue: db },
  { provide: SQL, useValue: pool },
  { provide: AiService, useFactory: () => new AiService(process.env.FIREWORKS_API_KEY, fetch) },
  { provide: ApiService, useFactory: deps => new ApiService(deps.get(DATABASE)) },
  { provide: AuthService, useFactory: deps => new AuthService(deps.get(DATABASE), process.env.JWT_SECRET) },
  { provide: DeploymentService, useFactory: deps => new DeploymentService(deps.get(SQL)) },
  { provide: SearchService, useFactory: deps => new SearchService(deps.get(SQL), deps.get(AiService)) },
  {
    provide: ProjectService,
    useFactory: deps => new ProjectService(deps.get(DATABASE), deps.get(DeploymentService), deps.get(SearchService)),
  },
  {
    provide: ChatService,
    useFactory: deps => new ChatService(deps.get(DATABASE), deps.get(SQL), deps.get(DeploymentService), deps.get(SearchService)),
  },
  {
    provide: AutotestService,
    useFactory: deps => new AutotestService(deps.get(DATABASE), deps.get(DeploymentService), deps.get(SearchService)),
  },
  { provide: SourceService, useFactory: deps => new SourceService(deps.get(DATABASE), deps.get(AiService)) },
  { provide: WidgetService, useFactory: deps => new WidgetService(deps.get(DATABASE), deps.get(ChatService)) },
);
