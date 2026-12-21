import { z } from "zod";

export const RegistrationDetails = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/),
}).strict();
export const WorkspaceRegistration = RegistrationDetails.extend({ registrationKey: z.string().uuid() });

export const OnboardingProfile = z.object({
  organization_name: z.string().trim().min(1).max(120),
  domain: z.string().trim().toLowerCase().min(3).max(253).regex(/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/),
  objectives: z.array(z.string().trim().min(1).max(300)).min(1).max(10),
  security_requirements: z.array(z.string().trim().min(1).max(300)).min(1).max(20),
  applications: z.array(z.object({
    connection_id: z.string().uuid(), classification: z.enum(["critical", "important", "standard"]),
    assets: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
    actions: z.array(z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/)).min(1).max(20),
    resources: z.array(z.string().regex(/^[a-z][a-z0-9_-]*$/)).min(1).max(20),
  }).strict()).max(20),
  terms_version: z.literal("service-evaluation-v1"), terms_accepted: z.boolean(),
}).strict();

export const OnboardingChange = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("save_profile"), revision: z.number().int().positive(), profile: OnboardingProfile }).strict(),
  z.object({ operation: z.literal("issue_domain_challenge") }).strict(),
  z.object({ operation: z.literal("revoke_domain_authorization") }).strict(),
  z.object({ operation: z.literal("refresh") }).strict(),
  z.object({ operation: z.literal("invite_administrator"), email: z.string().trim().toLowerCase().email().max(254), role: z.enum(["security_admin", "approver", "integration_admin", "auditor"]) }).strict(),
  z.object({ operation: z.literal("revoke_invitation"), invitationId: z.string().uuid() }).strict(),
  z.object({ operation: z.literal("propose_activation"), target: z.enum(["monitoring", "protection"]) }).strict(),
  z.object({ operation: z.literal("approve_activation"), proposalId: z.string().uuid(), bindingHash: z.string().regex(/^[a-f0-9]{64}$/), slot: z.enum(["owner", "security_admin"]) }).strict(),
  z.object({ operation: z.literal("complete_activation"), proposalId: z.string().uuid(), bindingHash: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
]);

export type OnboardingProfile = z.infer<typeof OnboardingProfile>;
