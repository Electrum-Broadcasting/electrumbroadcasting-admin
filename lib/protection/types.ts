export type ProtectionDomainStatus =
  | "clean"
  | "dirty"
  | "saving"
  | "saved"
  | "unconfirmed"
  | "retry-pending"
  | "failed"
  | "abandoned";

export type ProtectionAggregateStatus =
  | ProtectionDomainStatus
  | "partially-saved";

export interface ProtectionRetryContext {
  key: string;
  fingerprint: string;
}

export interface ProtectionDomainState {
  status: ProtectionDomainStatus;
  dirty: boolean;
  hasConfirmedWrite: boolean;
  retryContext?: ProtectionRetryContext;
}

export interface ProtectionDomainRegistration {
  sourceKey: string;
  domainKey: string;
  state: ProtectionDomainState;
}

export interface ProtectionSnapshot {
  status: ProtectionAggregateStatus;
  hasDirty: boolean;
  hasSaving: boolean;
  hasSaved: boolean;
  hasFailed: boolean;
  hasUnconfirmed: boolean;
  hasRetryPending: boolean;
  hasAbandoned: boolean;
  isPartiallySaved: boolean;
  isUnsafeToLeave: boolean;
  domains: readonly ProtectionDomainRegistration[];
}

export type ProtectionDomainEvent =
  | { type: "edit" }
  | { type: "begin" }
  | { type: "confirm"; dirtyAfterSave?: boolean }
  | { type: "fail"; dirty?: boolean }
  | { type: "unknown" }
  | { type: "retry-pending"; retryContext: ProtectionRetryContext }
  | { type: "retry-started" }
  | { type: "reconcile"; committed: boolean; dirtyAfterReconcile?: boolean }
  | { type: "revert" }
  | { type: "abandon" };

export type NavigationSource =
  | "shell-link"
  | "page-link"
  | "router-push"
  | "router-replace"
  | "router-back"
  | "router-forward"
  | "cancel"
  | "save-redirect"
  | "panorama-link"
  | "ingestion-link"
  | "city-switch"
  | "reload"
  | "tab-close"
  | "external-navigation";

export type NavigationKind = "in-app" | "unload";
export type NavigationDecision = "allow" | "warn" | "block";

export interface NavigationIntent {
  source: NavigationSource;
  kind: NavigationKind;
}

export type ProtectionPromptKind =
  | "dirty"
  | "partially-saved"
  | "unconfirmed"
  | "retry-pending"
  | "saving";

export interface ProtectionPromptChoice {
  id: "stay" | "leave";
  label: string;
}

export interface ProtectionPrompt {
  kind: ProtectionPromptKind;
  title: string;
  message: string;
  choices: readonly ProtectionPromptChoice[];
}

export interface NavigationEvaluation {
  decision: NavigationDecision;
  prompt: ProtectionPrompt | null;
}
