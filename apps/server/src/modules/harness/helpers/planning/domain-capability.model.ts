import type { IntentDomainCapability } from '@triplef/agent/prompts';
import type {
  DomainDataDescriptor,
  DomainDataInput,
} from '@triplef/agent/schemas';

/** Server-owned activation modes supported by the request-plan compiler. */
type DomainActivation = 'parent' | 'classifier' | 'subscription' | 'both';

/**
 * Declarative capability used for prompting and request-local plan compilation.
 * Worker, tool, resource, and side-effect policies are added to this same
 * capability by the later domain-definition registry rather than duplicated here.
 */
export interface DomainCapability extends IntentDomainCapability {
  /** Whether the classifier, exact-version subscriptions, or both may activate the domain. */
  readonly activation: DomainActivation;
  /** Exact-version input descriptors accepted from producer units; omit when none. */
  readonly consumes?: readonly DomainDataDescriptor[];
  /** Exact-version output descriptors produced by this domain. */
  readonly produces: readonly DomainDataDescriptor[];
  /** Any one of these enabled tools makes the domain available; omit when always available. */
  readonly enablingTools?: readonly string[];
  /** Server-defined task used when a compatible output activates an optional consumer. */
  readonly reactiveTask?: string;
  /** Exact-version task input granted to the derived consumer without exposing it to the classifier. */
  readonly reactiveInput?: DomainDataInput;
}
