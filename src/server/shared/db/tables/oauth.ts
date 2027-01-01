import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  snakeCase,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { sessions } from "./sessions.ts";
import { users } from "./users.ts";

// Better Auth's OAuth provider sets the columns of these tables. A migration
// adds the only client, which is the site's own CLI.
const oauthClients = snakeCase.table(
  "oauth_clients",
  {
    id: uuid().primaryKey().defaultRandom(),
    clientId: text().notNull().unique(),
    clientSecret: text(),
    clientDiscoveryId: text(),
    disabled: boolean().default(false),
    skipConsent: boolean(),
    enableEndSession: boolean(),
    subjectType: text(),
    scopes: text().array(),
    clientCredentialsScopes: text().array().default(sql`'{}'::text[]`),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow(),
    name: text(),
    uri: text(),
    icon: text(),
    contacts: text().array(),
    tos: text(),
    policy: text(),
    softwareId: text(),
    softwareVersion: text(),
    softwareStatement: text(),
    redirectUris: text().array().notNull(),
    postLogoutRedirectUris: text().array(),
    backchannelLogoutUri: text(),
    backchannelLogoutSessionRequired: boolean(),
    tokenEndpointAuthMethod: text(),
    applicationType: text(),
    jwks: text(),
    jwksUri: text(),
    grantTypes: text().array(),
    responseTypes: text().array(),
    requirePKCE: boolean(),
    dpopBoundAccessTokens: boolean().default(false),
    referenceId: text(),
    metadata: jsonb(),
  },
  (table) => [index("oauth_clients_user_id_idx").on(table.userId)],
);

// Holds only hashes of the tokens.
const oauthRefreshTokens = snakeCase.table(
  "oauth_refresh_tokens",
  {
    id: uuid().primaryKey().defaultRandom(),
    token: text().notNull().unique(),
    clientId: text()
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    sessionId: uuid().references(() => sessions.id, {
      onDelete: "set null",
    }),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    revoked: timestamp({ withTimezone: true }),
    rotatedAt: timestamp({ withTimezone: true }),
    rotationReplayResponse: text(),
    rotationReplayExpiresAt: timestamp({
      withTimezone: true,
    }),
    authTime: timestamp({ withTimezone: true }),
    confirmation: jsonb(),
    scopes: text().array().notNull(),
  },
  (table) => [
    index("oauth_refresh_tokens_client_id_idx").on(table.clientId),
    index("oauth_refresh_tokens_session_id_idx").on(table.sessionId),
    index("oauth_refresh_tokens_user_id_idx").on(table.userId),
    index("oauth_refresh_tokens_authorization_code_id_idx").on(table.authorizationCodeId),
    index("oauth_refresh_tokens_expires_at_idx").on(table.expiresAt),
  ],
);

// Holds only hashes of the tokens.
const oauthAccessTokens = snakeCase.table(
  "oauth_access_tokens",
  {
    id: uuid().primaryKey().defaultRandom(),
    token: text().notNull().unique(),
    clientId: text()
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    sessionId: uuid().references(() => sessions.id, {
      onDelete: "set null",
    }),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    refreshId: uuid().references(() => oauthRefreshTokens.id, {
      onDelete: "cascade",
    }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    revoked: timestamp({ withTimezone: true }),
    confirmation: jsonb(),
    scopes: text().array().notNull(),
  },
  (table) => [
    index("oauth_access_tokens_client_id_idx").on(table.clientId),
    index("oauth_access_tokens_session_id_idx").on(table.sessionId),
    index("oauth_access_tokens_user_id_idx").on(table.userId),
    index("oauth_access_tokens_authorization_code_id_idx").on(table.authorizationCodeId),
    index("oauth_access_tokens_refresh_id_idx").on(table.refreshId),
    index("oauth_access_tokens_expires_at_idx").on(table.expiresAt),
  ],
);

const oauthConsents = snakeCase.table(
  "oauth_consents",
  {
    id: uuid().primaryKey().defaultRandom(),
    clientId: text()
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    referenceId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    scopes: text().array().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("oauth_consents_client_id_idx").on(table.clientId),
    index("oauth_consents_user_id_idx").on(table.userId),
  ],
);

const deviceCodes = snakeCase.table(
  "device_codes",
  {
    id: uuid().primaryKey().defaultRandom(),
    deviceCode: text().notNull().unique(),
    userCode: text().notNull().unique(),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    status: text().notNull(),
    lastPolledAt: timestamp({ withTimezone: true }),
    pollingInterval: integer(),
    clientId: text(),
    scope: text(),
    resources: text().array(),
    oauthClientId: text().references(() => oauthClients.clientId, {
      onDelete: "cascade",
    }),
  },
  (table) => [
    index("device_codes_user_id_idx").on(table.userId),
    index("device_codes_expires_at_idx").on(table.expiresAt),
  ],
);

// The CLI uses none of the next three tables, but Better Auth's OAuth provider
// doesn't start without them.
const oauthResources = snakeCase.table("oauth_resources", {
  id: uuid().primaryKey().defaultRandom(),
  identifier: text().notNull().unique(),
  name: text().notNull(),
  accessTokenTtl: integer(),
  refreshTokenTtl: integer(),
  signingAlgorithm: text(),
  signingKeyId: text(),
  allowedScopes: text().array(),
  customClaims: jsonb(),
  dpopBoundAccessTokensRequired: boolean().default(false),
  disabled: boolean().default(false),
  createdAt: timestamp({ withTimezone: true }).defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow(),
  policyVersion: integer().default(1),
  metadata: jsonb(),
});

const oauthClientResources = snakeCase.table(
  "oauth_client_resources",
  {
    id: uuid().primaryKey().defaultRandom(),
    clientId: text()
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    resourceId: text()
      .notNull()
      .references(() => oauthResources.identifier, { onDelete: "cascade" }),
    metadata: jsonb(),
    createdAt: timestamp({ withTimezone: true }).defaultNow(),
  },
  (table) => [
    uniqueIndex("oauth_client_resources_client_id_resource_id_idx").on(
      table.clientId,
      table.resourceId,
    ),
    index("oauth_client_resources_resource_id_idx").on(table.resourceId),
  ],
);

const oauthClientAssertions = snakeCase.table("oauth_client_assertions", {
  id: text().primaryKey(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export {
  deviceCodes,
  oauthAccessTokens,
  oauthClientAssertions,
  oauthClientResources,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  oauthResources,
};
