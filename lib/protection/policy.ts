import type {
  NavigationDecision,
  NavigationEvaluation,
  NavigationIntent,
  ProtectionPrompt,
  ProtectionPromptChoice,
  ProtectionSnapshot,
} from "@/lib/protection/types";
import type { ProtectionCoordinator } from "@/lib/protection/coordinator";

const STAY: ProtectionPromptChoice = Object.freeze({ id: "stay", label: "Stay" });
const LEAVE: ProtectionPromptChoice = Object.freeze({
  id: "leave",
  label: "Leave without saving",
});

export function createProtectionPrompt(
  snapshot: ProtectionSnapshot,
): ProtectionPrompt | null {
  if (!snapshot.isUnsafeToLeave) return null;

  if (snapshot.hasSaving) {
    return {
      kind: "saving",
      title: "Work is being saved",
      message: "Wait for the current operation to finish before leaving.",
      choices: [STAY],
    };
  }
  if (snapshot.hasRetryPending) {
    return {
      kind: "retry-pending",
      title: "A save needs verification",
      message:
        "Leaving may lose retry information. The operation may already have completed; verify it before trying again.",
      choices: [STAY, LEAVE],
    };
  }
  if (snapshot.hasUnconfirmed) {
    return {
      kind: "unconfirmed",
      title: "The save result is unknown",
      message:
        "The server may have completed this operation. Verify the saved state before retrying.",
      choices: [STAY, { ...LEAVE, label: "Leave and verify later" }],
    };
  }
  if (snapshot.isPartiallySaved) {
    return {
      kind: "partially-saved",
      title: "Some changes are already saved",
      message:
        "Other changes are not confirmed. Leaving will not undo saved changes or save the remaining work.",
      choices: [STAY, LEAVE],
    };
  }
  return {
    kind: "dirty",
    title: "You have unsaved changes",
    message: "Leave without saving your changes?",
    choices: [STAY, LEAVE],
  };
}

export function decideNavigation(
  snapshot: ProtectionSnapshot,
  intent: NavigationIntent,
): NavigationDecision {
  if (!snapshot.isUnsafeToLeave) return "allow";
  if (snapshot.hasSaving && intent.kind === "in-app") return "block";
  return "warn";
}

/**
 * Pure evaluation interface for future Link/router integrations.
 * It does not navigate, render UI, or intercept browser events.
 */
export function createNavigationGuard(coordinator: ProtectionCoordinator) {
  return {
    evaluate(intent: NavigationIntent): NavigationEvaluation {
      const snapshot = coordinator.getSnapshot();
      const decision = decideNavigation(snapshot, intent);
      return {
        decision,
        prompt: decision === "allow" ? null : createProtectionPrompt(snapshot),
      };
    },
  };
}

export interface UnloadBridgeSnapshot {
  shouldWarn: boolean;
  message: string | null;
}

/**
 * Data-only beforeunload contract. Deliberately does not register DOM events.
 */
export function createUnloadBridge(coordinator: ProtectionCoordinator) {
  return {
    getSnapshot(): UnloadBridgeSnapshot {
      const shouldWarn = coordinator.getSnapshot().isUnsafeToLeave;
      return {
        shouldWarn,
        message: shouldWarn
          ? "You may have unsaved or unconfirmed work."
          : null,
      };
    },
  };
}
